import { useCallback, useEffect, useRef, useState } from 'react';

type Enemy = { name: string; hp: number; maxHp: number; damage: number; speed: number; reward: number; boss?: boolean };
type Save = { hp:number; maxHp:number; gold:number; potions:number; weapon:number; floor:number; kills:number };
const START: Save = { hp:100, maxHp:100, gold:0, potions:2, weapon:12, floor:1, kills:0 };
const enemyPool = [
  {name:'Костяной страж',hp:52,damage:9,speed:1.0,reward:12},
  {name:'Проклятый рыцарь',hp:76,damage:13,speed:.82,reward:18},
  {name:'Пепельный демон',hp:64,damage:11,speed:1.25,reward:16},
  {name:'Хранитель крипты',hp:145,damage:17,speed:.72,reward:45,boss:true}
];

function newEnemy(floor:number, kills:number): Enemy {
  const boss = kills > 0 && kills % 4 === 0;
  const base = boss ? enemyPool[3] : enemyPool[Math.floor(Math.random()*3)];
  const scale = 1 + (floor-1)*.18;
  return {...base, hp:Math.round(base.hp*scale), maxHp:Math.round(base.hp*scale), damage:Math.round(base.damage*scale)};
}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));

export default function App(){
  const [save,setSave]=useState<Save>(()=>{try{return {...START,...JSON.parse(localStorage.getItem('crypt-depths-action')||'{}')}}catch{return START}});
  const [enemy,setEnemy]=useState<Enemy>(()=>newEnemy(1,0));
  const [playerX,setPlayerX]=useState(22);
  const [enemyX,setEnemyX]=useState(76);
  const [stamina,setStamina]=useState(100);
  const [cooldown,setCooldown]=useState(0);
  const [enemyWindup,setEnemyWindup]=useState(false);
  const [message,setMessage]=useState('Существо шевелится в темноте. Не подпускайте его близко.');
  const [dead,setDead]=useState(false);
  const [busy,setBusy]=useState(false);
  const [flash,setFlash]=useState('');
  const keys=useRef<Record<string,boolean>>({});
  const loop=useRef<number|undefined>(undefined);
  const last=useRef(0);
  const enemyRef=useRef(enemy);
  const saveRef=useRef(save);
  const posRef=useRef({p:playerX,e:enemyX});
  const staminaRef=useRef(stamina);
  const cooldownRef=useRef(cooldown);
  const windRef=useRef(false);
  const deadRef=useRef(dead);
  const [hitNumber,setHitNumber]=useState(0);

  useEffect(()=>{localStorage.setItem('crypt-depths-action',JSON.stringify(save))},[save]);
  useEffect(()=>{enemyRef.current=enemy},[enemy]);
  useEffect(()=>{saveRef.current=save},[save]);
  useEffect(()=>{posRef.current={p:playerX,e:enemyX}},[playerX,enemyX]);
  useEffect(()=>{staminaRef.current=stamina},[stamina]);
  useEffect(()=>{cooldownRef.current=cooldown},[cooldown]);
  useEffect(()=>{windRef.current=enemyWindup},[enemyWindup]);
  useEffect(()=>{deadRef.current=dead},[dead]);
  useEffect(()=>{const tg=(window as any).Telegram?.WebApp;if(tg){tg.ready();tg.expand();tg.setHeaderColor?.('#09090d');tg.setBackgroundColor?.('#09090d')}},[]);

  const hurtPlayer=useCallback((amount:number)=>{
    setSave(s=>{const hp=Math.max(0,s.hp-amount);if(hp===0){setDead(true);setMessage('Вы пали в крипте. Забег окончен.')}else setMessage(`Враг наносит ${amount} урона. Отступите и найдите момент для атаки.`);return {...s,hp}});
    setFlash('hurt');window.setTimeout(()=>setFlash(''),260);
  },[]);

  useEffect(()=>{
    const tick=(time:number)=>{
      if(!last.current)last.current=time;
      const dt=Math.min((time-last.current)/1000,.05);last.current=time;
      if(!deadRef.current){
        let {p,e}=posRef.current;
        const left=keys.current['ArrowLeft']||keys.current['a'];
        const right=keys.current['ArrowRight']||keys.current['d'];
        if(left)p-=32*dt;if(right)p+=32*dt;
        p=clamp(p,8,90);
        setPlayerX(p);
        let s=staminaRef.current;
        s=clamp(s+22*dt,0,100);setStamina(s);
        let cd=Math.max(0,cooldownRef.current-dt);setCooldown(cd);
        if(!windRef.current && Math.abs(e-p)<34 && Math.random()<dt*.75){
          setEnemyWindup(true);
          window.setTimeout(()=>{
            if(!deadRef.current){
              const {p:now}=posRef.current;
              if(Math.abs(now-posRef.current.e)>23) setMessage('Вы увернулись от удара.');
              else hurtPlayer(enemyRef.current.damage);
            }
            setEnemyWindup(false);
          },650);
        }
        if(!windRef.current){
          const dir=p>e?1:-1;
          e+=dir*enemyRef.current.speed*8*dt;
          e=clamp(e,Math.max(12,p-58),Math.min(92,p+58));
          setEnemyX(e);
        }
      }
      loop.current=requestAnimationFrame(tick);
    };
    loop.current=requestAnimationFrame(tick);
    return()=>{if(loop.current)cancelAnimationFrame(loop.current)};
  },[hurtPlayer]);

  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.current[e.key===' '?'Space':e.key]=true;if(e.key===' '||e.key==='j')attack()};
    const up=(e:KeyboardEvent)=>{keys.current[e.key===' '?'Space':e.key]=false};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);
    return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up)};
  });

  function attack(){
    if(dead||busy||cooldownRef.current>0||staminaRef.current<18)return;
    const distance=Math.abs(posRef.current.p-posRef.current.e);
    if(distance>25){setMessage('Слишком далеко! Подойдите ближе к противнику.');return}
    setBusy(true);setCooldown(.55);setStamina(s=>s-18);setFlash('slash');
    const damage=saveRef.current.weapon+Math.floor(Math.random()*7);
    setHitNumber(n=>n+1);
    window.setTimeout(()=>{
      setEnemy(old=>{
        const hp=Math.max(0,old.hp-damage);
        if(hp===0){
          const reward=old.reward;
          setSave(s=>({...s,gold:s.gold+reward,kills:s.kills+1,floor:(s.kills+1)%4===0?s.floor+1:s.floor}));
          setMessage(`${old.name} повержен. Вы забрали ${reward} осколков.`);
          setBusy(false);
          window.setTimeout(()=>{
            setEnemy(newEnemy(saveRef.current.floor,saveRef.current.kills));
            setPlayerX(22);setEnemyX(76);setMessage('Из глубины вышел новый противник. Приготовьтесь.');
          },800);
        }else{setMessage(`Точный удар! ${damage} урона. Противник ещё держится.`);setBusy(false)}
        return {...old,hp};
      });
      setFlash(''); 
    },130);
  }

  function dodge(){
    if(dead||stamina<28)return;
    setStamina(s=>s-28);setPlayerX(x=>clamp(x+(x<50? -1:1)*19,8,90));setMessage('Вы резко уклонились. Используйте дистанцию.');setFlash('dodge');
    window.setTimeout(()=>setFlash(''),240);
  }
  function drink(){
    if(dead||save.potions<1||save.hp>=save.maxHp)return;
    setSave(s=>({...s,hp:Math.min(s.maxHp,s.hp+35),potions:s.potions-1}));setMessage('Зелье восстановило 35 здоровья.');setFlash('heal');window.setTimeout(()=>setFlash(''),350);
  }
  function upgrade(){
    if(save.gold<30||dead)return;
    setSave(s=>({...s,gold:s.gold-30,weapon:s.weapon+4}));setMessage('Оружие улучшено: урон увеличен на 4.');
  }
  function restart(){
    setSave({...START});setEnemy(newEnemy(1,0));setPlayerX(22);setEnemyX(76);setStamina(100);setCooldown(0);setDead(false);setMessage('Вы снова входите в крипту. На этот раз будьте осторожнее.');
  }

  const hpPct=save.hp/save.maxHp*100;
  const enemyPct=enemy.hp/enemy.maxHp*100;
  const distance=Math.abs(playerX-enemyX);
  return <main className="app">
    <header className="header"><div className="logo"><span>✦</span><div><b>CRYPT DEPTHS</b><small>ACTION ROGUELIKE</small></div></div><div className="floor">ЭТАЖ <b>{String(save.floor).padStart(2,'0')}</b></div></header>
    <section className="intro"><div className="kicker">ПОДЗЕМЕЛЬЕ НЕ ПРОЩАЕТ ОШИБОК</div><h1>Сразитесь<br/><em>с тьмой.</em></h1><p>Двигайтесь, атакуйте и уклоняйтесь. Выживает только тот, кто держит дистанцию.</p></section>
    <section className="stats">
      <div className="stat"><span>ЗДОРОВЬЕ</span><b>{save.hp}/{save.maxHp}</b><div className="meter red"><i style={{width:`${hpPct}%`}}/></div></div>
      <div className="stat"><span>ВЫНОСЛИВОСТЬ</span><b>{Math.round(stamina)}%</b><div className="meter gold"><i style={{width:`${stamina}%`}}/></div></div>
      <div className="stat"><span>ОСКОЛКИ</span><b className="amber">◆ {save.gold}</b></div>
    </section>
    <section className={`arena ${flash}`}>
      <div className="arena-top"><span>БОЕВАЯ ЗОНА</span><span className={enemyWindup?'warning':'status'}>{enemyWindup?'⚠ АТАКА ВРАГА':'● ВРАГ ОБНАРУЖЕН'}</span></div>
      <div className="mist mist-a"/><div className="mist mist-b"/>
      <div className="rune">ᚷ</div>
      <div className="enemy" style={{left:`${enemyX}%`}}><div className="enemy-glow"/><div className="enemy-sprite">{enemy.boss?'👹':enemy.name.includes('демон')?'😈':enemy.name.includes('рыцарь')?'🛡️':'💀'}</div>{enemyWindup&&<div className="tell">!</div>}</div>
      <div className={`hero-player ${flash==='slash'?'swing':''}`} style={{left:`${playerX}%`}}><span>🗡️</span></div>
      <div className="ground"/>
      <div className="arena-bottom"><span>ДИСТАНЦИЯ: {Math.round(distance)}м</span><span>{enemy.boss?'БОСС':'ПРОТИВНИК'}</span></div>
    </section>
    <section className="enemy-panel">
      <div className="enemy-title"><div><div className="kicker">ЦЕЛЬ</div><h2>{enemy.name}</h2></div><b>{enemy.hp}/{enemy.maxHp} HP</b></div>
      <div className="meter enemy-meter"><i style={{width:`${enemyPct}%`}}/></div>
      <div className="enemy-note">{enemyWindup?'Враг готовится нанести удар — уклоняйтесь!':'Следите за его движениями и атакуйте вблизи.'}</div>
    </section>
    <section className="message"><span>✧</span>{dead?'Ваше сознание меркнет. Крипта забирает своё.':message}</section>
    <section className="controls">
      <div className="control-label">УПРАВЛЕНИЕ</div>
      <div className="control-grid">
        <div className="movement"><button className="move" onPointerDown={()=>keys.current['ArrowLeft']=true} onPointerUp={()=>keys.current['ArrowLeft']=false} onPointerLeave={()=>keys.current['ArrowLeft']=false}>←</button><button className="move" onPointerDown={()=>keys.current['ArrowRight']=true} onPointerUp={()=>keys.current['ArrowRight']=false} onPointerLeave={()=>keys.current['ArrowRight']=false}>→</button></div>
        <div className="combat-buttons"><button className="attack" onClick={attack} disabled={dead||busy||cooldown>0||stamina<18}>⚔ АТАКА <small>{cooldown>0?cooldown.toFixed(1)+'с':'SPACE'}</small></button><button className="dodge" onClick={dodge} disabled={dead||stamina<28}>↗ УКЛОНЕНИЕ</button></div>
      </div>
      <div className="utility"><button onClick={drink} disabled={dead||save.potions<1||save.hp>=save.maxHp}>🧪 Зелье <b>{save.potions}</b></button><button onClick={upgrade} disabled={dead||save.gold<30}>⚒ Улучшить <b>30 ◆</b></button></div>
      {dead&&<button className="restart" onClick={restart}>НАЧАТЬ НОВЫЙ ЗАБЕГ</button>}
    </section>
    <footer><span>УБИЙСТВ: {save.kills}</span><span>УРОН ОРУЖИЯ: {save.weapon}+</span><span>CRYPT DEPTHS</span></footer>
  </main>;
}