export class ArenaNetwork extends EventTarget{
  constructor(){super();this.socket=null;this.connected=false;this.roomCode=null;this.selfId=null;this.retry=0;this.closedByUser=false;this.pending=[];this.connect()}
  connect(){this.closedByUser=false;const scheme=location.protocol==='https:'?'wss:':'ws:';const socket=new WebSocket(`${scheme}//${location.host}`);this.socket=socket;
    socket.addEventListener('open',()=>{this.connected=true;this.retry=0;this.emit('connection',{online:true});socket.send(JSON.stringify({type:'hello',name:localStorage.getItem('duel-name')||'Ranger',token:localStorage.getItem('duel-token')||''}));for(const msg of this.pending.splice(0))socket.send(JSON.stringify(msg));});
    socket.addEventListener('message',e=>{let msg;try{msg=JSON.parse(e.data)}catch{return}if(msg.type==='joined'){this.roomCode=msg.code;this.selfId=msg.self;}if(msg.type==='match-end')this.roomCode=msg.code||this.roomCode;this.emit(msg.type,msg)});
    socket.addEventListener('close',()=>{this.connected=false;this.emit('connection',{online:false});if(!this.closedByUser){const delay=Math.min(8000,700*2**this.retry++);setTimeout(()=>this.connect(),delay)}});
    socket.addEventListener('error',()=>{});
  }
  emit(type,detail){this.dispatchEvent(new CustomEvent(type,{detail}))}
  send(type,data={}){const msg={type,...data};if(this.socket?.readyState===WebSocket.OPEN)this.socket.send(JSON.stringify(msg));else if(type!=='input')this.pending.push(msg)}
  create(options){this.send('create',options)}
  join(code){this.send('join',{code})}
  quick(options){this.send('quick',options)}
  input(data){if(this.socket?.readyState===WebSocket.OPEN)this.socket.send(JSON.stringify({type:'input',...data}))}
  disconnect(){this.closedByUser=true;this.socket?.close();this.connected=false}
}
