/*
 * noVNC: HTML5 VNC client
 * Copyright (C) 2024 The noVNC authors
 * Licensed under MPL 2.0 (see LICENSE.txt)
 *
 * See README.md for usage and integration instructions.
 *
 */

import * as Log from '../util/logging.js';

export class H264Parser {
    constructor(data) {
        this._data = data;
        this._index = 0;
        this.profileIdc = null;
        this.constraintSet = null;
        this.levelIdc = null;
    }

    _getStartSequenceLen(index) {
        let data = this._data;
        if (data[index + 0] == 0 && data[index + 1] == 0 && data[index + 2] == 0 && data[index + 3] == 1) {
            return 4;
        }
        if (data[index + 0] == 0 && data[index + 1] == 0 && data[index + 2] == 1) {
            return 3;
        }
        return 0;
    }

    _indexOfNextNalUnit(index) {
        let data = this._data;
        for (let i = index; i < data.length; ++i) {
            if (this._getStartSequenceLen(i) != 0) {
                return i;
            }
        }
        return -1;
    }

    _parseSps(index) {
        this.profileIdc = this._data[index];
        this.constraintSet = this._data[index + 1];
        this.levelIdc = this._data[index + 2];
    }

    // first_mb_in_slice is the first ue(v) of a slice. Zero starts a
    // picture. A later slice of the same picture is non-zero.
    _firstMbInSlice(nal) {
        const rbsp = [];
        let zeros = 0;

        for (let i = 1; i < nal.length && rbsp.length < 4; i++) {
            if (zeros >= 2 && nal[i] === 0x03) {
                zeros = 0;
                continue;
            }
            rbsp.push(nal[i]);
            zeros = nal[i] === 0 ? zeros + 1 : 0;
        }
        if (rbsp.length === 0) {
            return 0;
        }

        const bitAt = (bit) => (rbsp[bit >> 3] >> (7 - (bit & 7))) & 1;
        let bit = 0;
        let leading = 0;
        while (bit < rbsp.length * 8 && bitAt(bit) === 0) {
            leading++;
            bit++;
            if (leading > 16) {
                return 0;
            }
        }
        if (bit >= rbsp.length * 8) {
            return 0;
        }
        bit++;
        let value = (1 << leading) - 1;
        for (let i = 0; i < leading; i++) {
            if (bit >= rbsp.length * 8) {
                break;
            }
            value = (value << 1) | bitAt(bit);
            bit++;
        }
        return value;
    }

    parse() {
        const startIndex = this._index;
        let isKey = false;
        let seenSlice = false;
        let sps = null;
        let pps = null;

        while (this._index < this._data.length) {
            const startSequenceLen = this._getStartSequenceLen(this._index);
            if (startSequenceLen == 0) {
                throw new Error('Invalid start sequence in bit stream');
            }

            const nalStart = this._index + startSequenceLen;
            let nextIndex = this._indexOfNextNalUnit(nalStart);
            if (nextIndex == -1) {
                nextIndex = this._data.length;
            }
            const nal = this._data.subarray(nalStart, nextIndex);
            if (nal.length < 1 || (nal[0] & 0x80)) {
                throw new Error('H264 parsing sanity check failed, forbidden zero bit is set');
            }
            const unitType = nal[0] & 0x1f;

            // Keep every slice of this picture in one chunk. The next
            // picture, or parameter sets that belong to it, stay for
            // the next call.
            if (seenSlice) {
                const samePicture = (unitType === 1 || unitType === 5) &&
                    this._firstMbInSlice(nal) !== 0;
                if (!samePicture) {
                    break;
                }
            }

            if (unitType === 5) {
                isKey = true;
            }
            if (unitType === 1 || unitType === 5) {
                seenSlice = true;
            } else if (unitType === 7) {
                this._parseSps(nalStart + 1);
                sps = new Uint8Array(nal);
            } else if (unitType === 8) {
                pps = new Uint8Array(nal);
            } else if (unitType !== 6 && unitType !== 9 && unitType !== 12) {
                Log.Warn("Unhandled unit type: ", unitType);
            }

            this._index = nextIndex;
        }

        if (startIndex === this._index) {
            return null;
        }

        return {
            frame: this._data.subarray(startIndex, this._index),
            key: isKey,
            sps: sps,
            pps: pps,
        };
    }
}


// Safari's VideoDecoder wants length-prefixed NALs plus the avcC
// record. The server sends Annex-B, which Chrome also accepts.
function lengthPrefixedNals(data) {
    const parser = new H264Parser(data);
    const nals = [];

    while (parser._index < data.length) {
        const startLen = parser._getStartSequenceLen(parser._index);
        if (startLen === 0) {
            throw new Error('Invalid start sequence in bit stream');
        }
        const nalStart = parser._index + startLen;
        let next = parser._indexOfNextNalUnit(nalStart);
        if (next === -1) {
            next = data.length;
        }
        nals.push(data.subarray(nalStart, next));
        parser._index = next;
    }

    let size = 0;
    for (let i = 0; i < nals.length; i++) {
        size += 4 + nals[i].length;
    }
    const out = new Uint8Array(size);
    let offset = 0;
    for (let i = 0; i < nals.length; i++) {
        const len = nals[i].length;
        out[offset] = (len >>> 24) & 0xff;
        out[offset + 1] = (len >>> 16) & 0xff;
        out[offset + 2] = (len >>> 8) & 0xff;
        out[offset + 3] = len & 0xff;
        out.set(nals[i], offset + 4);
        offset += 4 + len;
    }
    return out;
}

function avcDecoderConfigurationRecord(sps, pps) {
    const record = new Uint8Array(11 + sps.length + pps.length);
    record[0] = 1;
    record[1] = sps[1];
    record[2] = sps[2];
    record[3] = sps[3];
    record[4] = 0xff; // 4-byte NAL lengths
    record[5] = 0xe1; // one SPS
    record[6] = (sps.length >>> 8) & 0xff;
    record[7] = sps.length & 0xff;
    record.set(sps, 8);
    let i = 8 + sps.length;
    record[i++] = 1; // one PPS
    record[i++] = (pps.length >>> 8) & 0xff;
    record[i++] = pps.length & 0xff;
    record.set(pps, i);
    return record;
}

export class H264Context {
    constructor(width, height) {
        this.lastUsed = 0;
        this._width = width;
        this._height = height;
        this._profileIdc = null;
        this._constraintSet = null;
        this._levelIdc = null;
        this._decoder = null;
        this._description = null;
        this._pendingFrames = [];
    }

    _handleFrame(frame) {
        let pending = this._pendingFrames.shift();
        if (pending === undefined) {
            frame.close();
            return;
        }

        if (pending.timestamp != frame.timestamp) {
            throw new Error("Video frame timestamp mismatch. Expected " +
                frame.timestamp + " but but got " + pending.timestamp);
        }

        pending.frame = frame;
        pending.ready = true;
        pending.resolve();

        if (!pending.keep) {
            frame.close();
        }
    }

    _handleError(e) {
        // The browser closed the decoder. Throwing here covers the
        // session with the fatal error page. The next keyframe
        // configures a new decoder.
        Log.Warn("H.264 decoder was reset: " + e.message);
        this._discardDecoder();
    }

    _discardDecoder() {
        const pending = this._pendingFrames;
        this._pendingFrames = [];
        for (let i = 0; i < pending.length; i++) {
            pending[i].frame = null;
            pending[i].ready = true;
            pending[i].keep = false;
            pending[i].resolve();
        }

        const decoder = this._decoder;
        this._decoder = null;
        if (decoder !== null && decoder.state !== 'closed') {
            try {
                decoder.close();
            } catch (err) {
                // The browser may already have closed it.
            }
        }
    }

    _configureDecoder(profileIdc, constraintSet, levelIdc) {
        if (this._decoder === null || this._decoder.state === 'closed') {
            this._decoder = new VideoDecoder({
                output: frame => this._handleFrame(frame),
                error: e => this._handleError(e),
            });
        }
        const codec = 'avc1.' +
            profileIdc.toString(16).padStart(2, '0') +
            constraintSet.toString(16).padStart(2, '0') +
            levelIdc.toString(16).padStart(2, '0');
        this._decoder.configure({
            codec: codec,
            codedWidth: this._width,
            codedHeight: this._height,
            description: this._description,
            optimizeForLatency: true,
        });
    }

    _preparePendingFrame(timestamp) {
        let pending = {
            timestamp: timestamp,
            promise: null,
            resolve: null,
            frame: null,
            ready: false,
            keep: false,
        };
        pending.promise = new Promise((resolve) => {
            pending.resolve = resolve;
        });
        this._pendingFrames.push(pending);

        return pending;
    }

    decode(payload) {
        let parser = new H264Parser(payload);
        let result = null;

        // Ideally, this timestamp should come from the server, but we'll just
        // approximate it instead.
        let timestamp = Math.round(window.performance.now() * 1e3);

        while (true) {
            let encodedFrame = parser.parse();
            if (encodedFrame === null) {
                break;
            }

            if (encodedFrame.sps !== null && encodedFrame.pps !== null) {
                this._profileIdc = encodedFrame.sps[1];
                this._constraintSet = encodedFrame.sps[2];
                this._levelIdc = encodedFrame.sps[3];
                this._description = avcDecoderConfigurationRecord(
                    encodedFrame.sps, encodedFrame.pps);
            }

            if (this._decoder === null || this._decoder.state !== 'configured') {
                if (!encodedFrame.key) {
                    Log.Warn("Missing key frame. Can't decode until one arrives");
                    continue;
                }
                if (this._description === null) {
                    Log.Warn('Cannot config decoder. Have not received SPS and PPS yet.');
                    continue;
                }
                this._configureDecoder(this._profileIdc, this._constraintSet,
                                       this._levelIdc);
            }

            result = this._preparePendingFrame(timestamp);

            const chunk = new EncodedVideoChunk({
                timestamp: timestamp,
                type: encodedFrame.key ? 'key' : 'delta',
                data: lengthPrefixedNals(encodedFrame.frame),
            });

            try {
                this._decoder.decode(chunk);
            } catch (e) {
                Log.Warn("Failed to decode:", e);
            }
        }

        // We only keep last frame of each payload
        if (result !== null) {
            result.keep = true;
        }

        return result;
    }
}

export default class H264Decoder {
    constructor() {
        this._tick = 0;
        this._contexts = {};
    }

    _contextId(x, y, width, height) {
        return [x, y, width, height].join(',');
    }

    _findOldestContextId() {
        let oldestTick = Number.MAX_VALUE;
        let oldestKey = undefined;
        for (const [key, value] of Object.entries(this._contexts)) {
            if (value.lastUsed < oldestTick) {
                oldestTick = value.lastUsed;
                oldestKey = key;
            }
        }
        return oldestKey;
    }

    _releaseOtherContexts(x, y, width, height) {
        const keep = this._contextId(x, y, width, height);
        for (const [id, context] of Object.entries(this._contexts)) {
            if (id !== keep) {
                context._discardDecoder();
                delete this._contexts[id];
            }
        }
    }

    _createContext(x, y, width, height) {
        const maxContexts = 64;
        if (Object.keys(this._contexts).length >= maxContexts) {
            let oldestContextId = this._findOldestContextId();
            const oldest = this._contexts[oldestContextId];
            if (oldest !== undefined) {
                oldest._discardDecoder();
            }
            delete this._contexts[oldestContextId];
        }
        let context = new H264Context(width, height);
        this._contexts[this._contextId(x, y, width, height)] = context;
        return context;
    }

    _getContext(x, y, width, height) {
        let context = this._contexts[this._contextId(x, y, width, height)];
        return context !== undefined ? context : this._createContext(x, y, width, height);
    }

    _resetContext(x, y, width, height) {
        const id = this._contextId(x, y, width, height);
        const context = this._contexts[id];
        if (context !== undefined) {
            context._discardDecoder();
        }
        delete this._contexts[id];
    }

    _resetAllContexts() {
        for (const context of Object.values(this._contexts)) {
            context._discardDecoder();
        }
        this._contexts = {};
    }

    decodeRect(x, y, width, height, sock, display, depth) {
        const resetContextFlag = 1;
        const resetAllContextsFlag = 2;

        if (sock.rQwait("h264 header", 8)) {
            return false;
        }

        const length = sock.rQshift32();
        const flags = sock.rQshift32();

        if (sock.rQwait("h264 payload", length, 8)) {
            return false;
        }

        if (flags & resetAllContextsFlag) {
            this._resetAllContexts();
        } else if (flags & resetContextFlag) {
            this._resetContext(x, y, width, height);
            this._releaseOtherContexts(x, y, width, height);
        }

        let context = this._getContext(x, y, width, height);
        context.lastUsed = this._tick++;

        if (length !== 0) {
            let payload = sock.rQshiftBytes(length, false);
            let frame = context.decode(payload);
            if (frame !== null) {
                display.videoFrame(x, y, width, height, frame);
            }
        }

        return true;
    }
}
