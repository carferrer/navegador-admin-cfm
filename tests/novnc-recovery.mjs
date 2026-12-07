import assert from 'node:assert/strict';

export async function testNoVNCRecovery(frame,pass) {
  const result=await frame.evaluate(async()=>{
    const {default:H264Decoder}=await import('./core/decoders/h264.js');
    const {default:Display}=await import('./core/display.js');
    const decoder=new H264Decoder();
    const context=decoder._createContext(0,0,100,100);
    let resolved=0,closed=0,lateClosed=0;
    const pending={ready:false,keep:true,resolve:()=>resolved++};
    context._pendingFrames=[pending];
    context._decoder={state:'configured',close:()=>closed++};
    context._handleError(new Error('simulated reclaimed decoder'));
    context._handleFrame({close:()=>lateClosed++});
    const resetOK=resolved===1&&closed===1&&lateClosed===1&&pending.ready&&pending.frame===null&&context._decoder===null;
    const resized=decoder._createContext(0,0,200,200);
    context._decoder={state:'configured',close:()=>closed++};
    decoder._releaseOtherContexts(0,0,200,200);
    const resizeOK=closed===2&&Object.values(decoder._contexts).length===1&&Object.values(decoder._contexts)[0]===resized;
    // A newer undecoded frame must not discard the picture we can already draw.
    const display=Object.create(Display.prototype);
    display._fbWidth=200;display._fbHeight=200;
    let released=0;
    const old={type:'frame',x:0,y:0,width:200,height:200,frame:{ready:true,frame:{close:()=>released++}}};
    const next={type:'frame',x:0,y:0,width:200,height:200,frame:{ready:false,frame:null}};
    const flip={type:'flip'};
    display._renderQ=[old,next,flip];
    const waitingOK=!display._dropOlderReadyFrames()&&display._renderQ[0]===old&&released===0;
    next.frame.ready=true;next.frame.frame={close(){}};
    const latestOK=display._dropOlderReadyFrames()&&display._renderQ[0]===next&&display._renderQ[1]===flip&&released===1;
    return {resetOK,resizeOK,waitingOK,latestOK};
  });
  assert.deepEqual(result,{resetOK:true,resizeOK:true,waitingOK:true,latestOK:true});
  pass('noVNC recovers reclaimed H.264 decoder, releases resized contexts and keeps newest drawable frame');
}
