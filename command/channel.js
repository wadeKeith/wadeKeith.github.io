'use strict';
// The host key is pinned in the published client. The route file contains no credentials.
const secureDesk=(()=>{
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const encode=b=>btoa(String.fromCharCode(...b));
  const pinned='reMHbyreLtH6tycdZ90Uf97+L6Lyggod9RruJCmW4EE=';
  const serverKey=decode(pinned);
  let route='',pair=null;
  async function getRoute(){
    if(route)return route;
    const r=await fetch('./connect.json?ts='+Date.now(),{redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(7500)});
    if(!r.ok)throw Error('指挥部地址暂不可用');
    const record=await r.json();
    if(record.key!==pinned||!/^https:\/\/[a-z0-9-]{4,100}\.trycloudflare\.com$/.test(record.endpoint))throw Error('指挥部身份校验失败');
    route=record.endpoint;
    return route;
  }
  async function send(op,args,session){
    if(self!==top||location.origin!=='https://yincheng429.cn')throw Error('请在官方页面打开指挥部');
    pair ||= nacl.box.keyPair();
    const keys=pair;
    const nonce=nacl.randomBytes(nacl.box.nonceLength);
    const payload=new TextEncoder().encode(JSON.stringify({op,args,session,time:Math.floor(Date.now()/1000)}));
    const sealed=nacl.box(payload,nonce,serverKey,keys.secretKey);
    const body=encode(new Uint8Array([...keys.publicKey,...nonce,...sealed]));
    try{
      const url=await getRoute();
      const result=await fetch(url+'/exchange',{method:'POST',headers:{'Content-Type':'text/plain'},
        redirect:'error',referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store',body,
        signal:AbortSignal.timeout(12500)});
      if(!result.ok)throw Error('连接不可用');
      const packed=new Uint8Array(await result.arrayBuffer());
      const clear=nacl.box.open(packed.slice(24),packed.slice(0,24),serverKey,keys.secretKey);
      if(!clear)throw Error('返回数据无法验证');
      const reply=JSON.parse(new TextDecoder().decode(clear));
      if(reply.nonce!==encode(nonce))throw Error('响应与当前请求不匹配');
      return reply;
    }catch{
      route='';
      throw Error(op==='dispatch'?'投递回执暂不可读，请先查看记录，不要重复发送。':'暂时无法验证实时连接，正在重新连接。');
    }
  }
  return {send,clear:()=>{if(pair)pair.secretKey.fill(0);pair=null}};
})();
