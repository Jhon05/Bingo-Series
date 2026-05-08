'use strict';

const $ = id => document.getElementById(id);
const TOPICS = {
  t14: { week:'14', date:'Mayo 4 - Mayo 8', title:'Series de Potencias', short:'Potencias' },
  t15: { week:'15', date:'Mayo 11 - Mayo 15', title:'Series de Taylor', short:'Taylor' },
  t16: { week:'16', date:'Mayo 18 - Mayo 22', title:'Aproximación de funciones usando Series de Potencias', short:'Aproximación' }
};
const AVATARS = ['A','B','C','D','E','F'];
const AVATAR_COLORS = ['#ffd66e','#65e9ff','#ff61a6','#8cffb5','#caa7ff','#ff9f6e'];
const LETTERS = ['B','I','N','G','O'];
const CELL_SYMBOLS = ['∞','Σ','π','√','ƒ','∫','∆','λ','Ω','θ','α','β','γ','μ','≈','±','∂','∇','◇','★','◆','⬡','✦','✧','✺','✹','✷','✶','⬟','⬢'];

const state = {
  unlocked:false,
  started:false,
  selectedTopics:['t14','t15','t16'],
  level:'medio',
  timePerBall:60,
  players:[],
  currentPlayerIndex:0,
  questionBank:[],
  usedQuestionIds:new Set(),
  currentQuestion:null,
  selectedPatterns:[],
  currentCandidateIndices:[],
  correctCellIndex:null,
  currentStart:0,
  timer:null,
  timeLeft:0,
  timerPaused:false,
  pauseEvents:[],
  activeCellIndex:null,
  ballNumber:0,
  waitingForContinue:false,
  securityEvents:[],
  securityArmed:false,
  voided:false,
  voidReason:'',
  gameStartedAt:null,
  gameEndedAt:null,
  gameDurationSeconds:3600,
  globalTimeLeft:3600,
  globalTimer:null,
  currentQuestionInCard:true,
  fullscreenLastAttempt:0,
  fullscreenLockActive:false,
  securityLocked:false,
  securityLockReason:'',
  securityTimerWasRunning:false,
  securityGlobalWasRunning:false,
  launched:false,
  fitTicking:false
};

function nowStamp(){ return new Date().toLocaleTimeString('es-CO',{hour12:false}); }
function shuffle(array){ return array.map(v=>[Math.random(),v]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); }
function sample(array,n){ return shuffle(array).slice(0,n); }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;' }[m])); }
function typeset(){ if(window.MathJax?.typesetPromise){ window.MathJax.typesetPromise().catch(()=>{}); } }
function vibrate(ms=60){ if(navigator.vibrate) navigator.vibrate(ms); }
function beep(freq=660,duration=.08){
  try{
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq; osc.type = 'sine';
    gain.gain.setValueAtTime(.05,ctx.currentTime);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + duration);
  }catch(e){}
}


function updateViewportVars(){
  const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
  const vh = window.innerHeight || document.documentElement.clientHeight || 768;
  document.documentElement.style.setProperty('--app-vw', `${vw}px`);
  document.documentElement.style.setProperty('--app-vh', `${vh}px`);
  document.documentElement.dataset.viewport = vw < 760 ? 'phone' : (vw < 1180 ? 'tablet' : 'desktop');
  document.documentElement.dataset.orientation = vw >= vh ? 'landscape' : 'portrait';
}


function scheduleLayoutFit(){
  if(state.fitTicking) return;
  state.fitTicking = true;
  requestAnimationFrame(()=>{
    state.fitTicking = false;
    fitLaunchGate();
    fitActiveStartPanel();
    fitGameToResolution();
  });
}

function fitLaunchGate(){
  const card = document.querySelector('.launch-card');
  if(!card) return;
  card.style.setProperty('--launch-scale','1');
  const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
  const vh = window.innerHeight || document.documentElement.clientHeight || 768;
  const margin = 16;
  const scale = Math.min(1, (vw - margin*2) / Math.max(1, card.scrollWidth), (vh - margin*2) / Math.max(1, card.scrollHeight));
  card.style.setProperty('--launch-scale', String(Math.max(.62, scale).toFixed(3)));
}

function fitActiveStartPanel(){
  document.querySelectorAll('.hero-card,.setup-card').forEach(el=>el.style.setProperty('--fit-scale','1'));
  const activeCard = document.querySelector('.screen.active .hero-card, .screen.active .setup-card');
  if(!activeCard || !$('gameScreen')?.classList.contains('hidden')) return;
  const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
  const vh = window.innerHeight || document.documentElement.clientHeight || 768;
  const margin = Math.max(8, Math.min(22, vw * .018));
  const w = Math.max(1, activeCard.scrollWidth);
  const h = Math.max(1, activeCard.scrollHeight);
  const scale = Math.min(1, (vw - margin*2) / w, (vh - margin*2) / h);
  activeCard.style.setProperty('--fit-scale', String(Math.max(.52, scale).toFixed(3)));
}

function fitGameToResolution(){
  const game = $('gameScreen');
  if(!game || game.classList.contains('hidden')) return;
  const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
  const vh = window.innerHeight || document.documentElement.clientHeight || 768;
  const compact = vw < 980 || vh < 690;
  document.documentElement.classList.toggle('compact-game', compact);
  game.classList.add('no-cut-game');
  const area = document.querySelector('.bingo-area');
  const word = document.querySelector('.bingo-word');
  const top = document.querySelector('.bingo-top');
  if(area){
    const rect = area.getBoundingClientRect();
    const reserved = (word?.getBoundingClientRect().height || 0) + (top?.getBoundingClientRect().height || 0) + (compact ? 22 : 46);
    const size = Math.floor(Math.max(150, Math.min(rect.width - 12, rect.height - reserved)));
    document.documentElement.style.setProperty('--board-size', `${size}px`);
  }
}

function activateInitialFullscreenGate(){
  document.body.classList.add('needs-fullscreen');
  showScreen('lockScreen');
  scheduleLayoutFit();
  requestFullscreenSoft().then(ok=>{
    if(ok){
      document.body.classList.remove('needs-fullscreen');
      state.launched = true;
      scheduleLayoutFit();
    }
  });
}

function enterFromLaunchGate(){
  requestFullscreenSoft().finally(()=>{
    document.body.classList.remove('needs-fullscreen');
    state.launched = true;
    showScreen('lockScreen');
    scheduleLayoutFit();
    setTimeout(scheduleLayoutFit,250);
  });
}

function isFullscreenActive(){
  return !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
}

function requestFullscreenSoft(){
  const now = Date.now();
  if(now - state.fullscreenLastAttempt < 450) return Promise.resolve(false);
  state.fullscreenLastAttempt = now;
  const el = document.documentElement;
  const request = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
  if(!request) return Promise.resolve(false);
  try{
    const result = request.call(el, {navigationUI:'hide'});
    if(result && typeof result.then === 'function'){
      return result.then(()=>{
        if(!state.securityLocked){
          state.fullscreenLockActive = false;
          if($('fullscreenBlock')) $('fullscreenBlock').classList.add('hidden');
        }
        updateViewportVars();
        scheduleLayoutFit();
        return true;
      }).catch(()=>false);
    }
    if(!state.securityLocked){
      state.fullscreenLockActive = false;
      if($('fullscreenBlock')) $('fullscreenBlock').classList.add('hidden');
    }
    updateViewportVars();
    scheduleLayoutFit();
    return Promise.resolve(true);
  }catch(e){
    return Promise.resolve(false);
  }
}

function updateSecurityOverlayText(reason='') {
  const p = $('fullscreenBlock')?.querySelector('p');
  const counter = $('securityAttemptCounter');
  const input = $('securityTeacherPassword');
  const err = $('securityUnlockError');
  const title = $('securityOverlayTitle');
  if(title) title.textContent = state.securityLocked ? 'Juego bloqueado por seguridad' : 'Pantalla completa requerida';
  if(counter) counter.textContent = `${state.securityEvents.length}/3`;
  // IMPORTANTE: no borrar input.value aquí.
  // Esta función se ejecuta varias veces mientras el bloqueo está activo
  // (resize, setInterval de fullscreen, cambios de estado). Si se borra el
  // campo en cada refresco, el docente no alcanza a escribir la contraseña.
  if(err && !input?.value) err.textContent = '';
  if(p){
    const msg = reason || state.securityLockReason || 'Se detectó una salida del modo seguro.';
    p.innerHTML = state.securityLocked
      ? `Intento registrado: <b>${escapeHtml(msg)}</b>. El estudiante no puede continuar. El docente debe escribir su contraseña privada para desbloquear y regresar a pantalla completa. Al tercer intento crítico el quiz se anula automáticamente.`
      : 'La partida debe permanecer siempre en pantalla completa. El juego queda bloqueado hasta regresar al modo fullscreen.';
  }
}

function showSecurityOverlay(reason='Pantalla completa requerida'){
  state.fullscreenLockActive = true;
  if($('fullscreenBlock')){
    $('fullscreenBlock').classList.remove('hidden');
    updateSecurityOverlayText(reason);
    setTimeout(()=>{
      const input = $('securityTeacherPassword');
      if(input && document.activeElement !== input && !input.value){
        input.focus({preventScroll:true});
      }
    },120);
  }
}

function hideSecurityOverlay(){
  state.fullscreenLockActive = false;
  if($('fullscreenBlock')) $('fullscreenBlock').classList.add('hidden');
}

function enforceFullscreen(reason='Pantalla completa requerida', record=false){
  updateViewportVars();
  if(!state.securityArmed || !state.started || state.voided) return false;
  if(state.securityLocked){
    showSecurityOverlay(state.securityLockReason || reason);
    return true;
  }
  if(isFullscreenActive()){
    hideSecurityOverlay();
    return false;
  }
  showSecurityOverlay(reason);
  if(record) recordSecurityEvent(reason);
  requestFullscreenSoft();
  return true;
}

function requireFullscreenForAction(){
  if(state.securityLocked){
    showSecurityOverlay(state.securityLockReason || 'Juego bloqueado por seguridad');
    return true;
  }
  return enforceFullscreen('Acción intentada fuera de pantalla completa', false);
}

function lockForTeacher(reason){
  if(state.securityLocked || state.voided) return;
  state.securityLocked = true;
  state.securityLockReason = reason;
  state.securityTimerWasRunning = !!state.timer;
  state.securityGlobalWasRunning = !!state.globalTimer;
  stopTimer();
  stopGlobalTimer();
  updateTimerUI();
  showSecurityOverlay(reason);
  requestFullscreenSoft();
}

function unlockSecurityByTeacher(){
  const pass = $('securityTeacherPassword')?.value || '';
  const err = $('securityUnlockError');
  if(!validTeacherPassword(pass)){
    if(err) err.textContent = 'Clave docente incorrecta. Intente nuevamente.';
    return;
  }
  requestFullscreenSoft().then(()=>{
    setTimeout(()=>{
      if(!isFullscreenActive()){
        if(err) err.textContent = 'Primero debe regresar a pantalla completa para continuar.';
        showSecurityOverlay(state.securityLockReason || 'Pantalla completa requerida');
        return;
      }
      state.securityLocked = false;
      state.securityLockReason = '';
      if($('securityTeacherPassword')) $('securityTeacherPassword').value = '';
      hideSecurityOverlay();
      if(state.securityGlobalWasRunning && state.started && !state.voided) startGlobalTimer();
      if(state.securityTimerWasRunning && state.currentQuestion && !state.waitingForContinue && !state.timerPaused) startTimer();
      state.securityTimerWasRunning = false;
      state.securityGlobalWasRunning = false;
      renderSecurity();
      scheduleLayoutFit();
    }, 150);
  });
}

function q(id, topicKey, type, prompt, answer, hint, explanation, minSolve=15){
  return { id, topicKey, week:TOPICS[topicKey].week, topic:TOPICS[topicKey].title, type, prompt, answer, hint, explanation, minSolve };
}

function buildQuestionBank(){
  return [
    q('P14-01','t14','Cálculo',String.raw`Para la serie geométrica \[\sum_{n=0}^{\infty}x^n\] identifica la suma cuando \(|x|<1\).`,String.raw`\(\frac{1}{1-x}\)`,String.raw`Usa la fórmula \(1+r+r^2+\cdots=\frac{1}{1-r}\).`,String.raw`La razón es \(r=x\). Por tanto, la suma es \(\frac{1}{1-x}\).`),
    q('P14-02','t14','Cálculo',String.raw`Encuentra la suma de \[\sum_{n=0}^{\infty}(-x)^n\] para \(|x|<1\).`,String.raw`\(\frac{1}{1+x}\)`,String.raw`La razón geométrica es \(-x\).`,String.raw`La suma es \(\frac{1}{1-(-x)}=\frac{1}{1+x}\).`),
    q('P14-03','t14','Cálculo',String.raw`Para \[\sum_{n=0}^{\infty}(2x)^n\] escribe la suma como función de \(x\).`,String.raw`\(\frac{1}{1-2x}\)`,String.raw`Identifica la razón \(r=2x\).`,String.raw`Si \(|2x|<1\), la suma es \(\frac{1}{1-2x}\).`),
    q('P14-04','t14','Radio',String.raw`Calcula el radio de convergencia de \[\sum_{n=1}^{\infty} n x^n.\]`,String.raw`\(R=1\) para \(\sum n x^n\)`,String.raw`Usa prueba de la raíz o del cociente.`,String.raw`Como \(\sqrt[n]{n}\to1\), se obtiene \(|x|<1\), luego \(R=1\).`),
    q('P14-05','t14','Radio',String.raw`Calcula el radio de convergencia de \[\sum_{n=1}^{\infty}\frac{(x-3)^n}{n}.\]`,String.raw`\(R=1\) centrada en \(3\)`,String.raw`El factor \(1/n\) no cambia el radio frente a una geométrica.`,String.raw`La prueba de la raíz da \(|x-3|<1\).`),
    q('P14-06','t14','Intervalo',String.raw`Determina el intervalo abierto de convergencia de \[\sum_{n=0}^{\infty}\frac{(x-2)^n}{3^n}.\]`,String.raw`\((-1,5)\)`,String.raw`Convierte el término en \(((x-2)/3)^n\).`,String.raw`Se requiere \(|(x-2)/3|<1\), es decir \(-1<x<5\).`),
    q('P14-07','t14','Intervalo',String.raw`Una serie de potencias está centrada en \(a=4\) y tiene radio \(R=2\). ¿Cuál es su intervalo abierto?`,String.raw`\((2,6)\)`,String.raw`Un intervalo de radio \(R\) alrededor de \(a\) es \((a-R,a+R)\).`,String.raw`Con \(a=4\) y \(R=2\), el intervalo es \((2,6)\).`,8),
    q('P14-08','t14','Radio',String.raw`Calcula el radio de convergencia de \[\sum_{n=0}^{\infty} n!\,x^n.\]`,String.raw`\(R=0\)`,String.raw`El factorial crece demasiado rápido.`,String.raw`Por cociente, \(\left|\frac{(n+1)!x^{n+1}}{n!x^n}\right|=(n+1)|x|\), que diverge si \(x\ne0\).`),
    q('P14-09','t14','Radio',String.raw`Calcula el radio de convergencia de \[\sum_{n=0}^{\infty}\frac{x^n}{n!}.\]`,String.raw`\(R=\infty\)`,String.raw`Esta es la serie de \(e^x\).`,String.raw`Por cociente queda \(|x|/(n+1)\to0\), para todo \(x\).`),
    q('P14-10','t14','Derivación',String.raw`Si \(\frac{1}{1-x}=\sum_{n=0}^{\infty}x^n\), ¿qué función representa \[\sum_{n=1}^{\infty}n x^{n-1}\]?`,String.raw`\(\frac{1}{(1-x)^2}\)`,String.raw`Deriva término a término la serie geométrica.`,String.raw`Al derivar \(\frac{1}{1-x}\) se obtiene \(\frac{1}{(1-x)^2}\).`),
    q('P14-11','t14','Derivación',String.raw`Identifica la suma de \[\sum_{n=1}^{\infty}n x^n\] para \(|x|<1\).`,String.raw`\(\frac{x}{(1-x)^2}\)`,String.raw`Multiplica por \(x\) el resultado de la derivada de la geométrica.`,String.raw`Como \(\sum n x^{n-1}=\frac{1}{(1-x)^2}\), al multiplicar por \(x\) queda \(\frac{x}{(1-x)^2}\).`),
    q('P14-12','t14','Fórmula',String.raw`¿Qué función tiene la expansión \[\sum_{n=1}^{\infty}(-1)^{n+1}\frac{x^n}{n}\] cerca de \(0\)?`,String.raw`\(\ln(1+x)\)`,String.raw`Recuerda la serie clásica del logaritmo.`,String.raw`La expansión de Maclaurin de \(\ln(1+x)\) es esa serie.`),
    q('P14-13','t14','Fórmula',String.raw`Reconoce la función de la serie \[\sum_{n=0}^{\infty}(-1)^n\frac{x^{2n+1}}{2n+1}.\]`,String.raw`\(\arctan(x)\)`,String.raw`Es una serie alternante con potencias impares.`,String.raw`La serie de Maclaurin de \(\arctan(x)\) es \(x-x^3/3+x^5/5-\cdots\).`),
    q('P14-14','t14','Coeficiente',String.raw`Encuentra el coeficiente de \(x^4\) en \[\frac{1}{1-3x}.\]`,String.raw`\(81\)`,String.raw`Usa \(\frac{1}{1-3x}=\sum(3x)^n\).`,String.raw`El término con \(x^4\) es \(3^4x^4=81x^4\).`),
    q('P14-15','t14','Intervalo',String.raw`El intervalo de convergencia de la serie de Maclaurin de \(\ln(1+x)\) es:`,String.raw`\((-1,1]\)`,String.raw`Revisa los extremos \(x=1\) y \(x=-1\).`,String.raw`En \(x=1\) converge a la serie armónica alternante; en \(x=-1\) diverge.`),
    q('P14-16','t14','Intervalo',String.raw`Determina el intervalo de convergencia de \[\sum_{n=1}^{\infty}\frac{x^n}{n}.\]`,String.raw`\([-1,1)\)`,String.raw`En \(x=-1\) aparece la alternante; en \(x=1\), la armónica.`,String.raw`Converge para \(|x|<1\), también en \(x=-1\), pero no en \(x=1\).`),
    q('P14-17','t14','Conceptual',String.raw`En una serie \(\sum a_n(x-c)^n\), el número \(c\) se llama:`,String.raw`Centro de la serie`,String.raw`Es el punto alrededor del cual se expanden las potencias.`,String.raw`La serie se organiza con potencias de \((x-c)\), por eso \(c\) es el centro.`,6),
    q('P14-18','t14','V/F',String.raw`Verdadero o falso: una serie de potencias siempre converge en su centro.`,String.raw`Verdadero: converge en el centro`,String.raw`Sustituye \(x=c\).`,String.raw`En \(x=c\), todos los términos con \((x-c)^n\) se anulan salvo el término inicial.`,5),

    q('P15-01','t15','Taylor',String.raw`Escribe el polinomio de Maclaurin de grado \(3\) para \(e^x\).`,String.raw`\(1+x+\frac{x^2}{2}+\frac{x^3}{6}\)`,String.raw`Todas las derivadas de \(e^x\) en \(0\) valen \(1\).`,String.raw`Se usa \(e^x=\sum_{n=0}^{\infty}\frac{x^n}{n!}\).`),
    q('P15-02','t15','Taylor',String.raw`Escribe el polinomio de Maclaurin de grado \(5\) para \(\sin x\).`,String.raw`\(x-\frac{x^3}{6}+\frac{x^5}{120}\)`,String.raw`La serie de \(\sin x\) usa solo potencias impares.`,String.raw`\(\sin x=x-x^3/3!+x^5/5!-\cdots\).`),
    q('P15-03','t15','Taylor',String.raw`Escribe el polinomio de Maclaurin de grado \(4\) para \(\cos x\).`,String.raw`\(1-\frac{x^2}{2}+\frac{x^4}{24}\)`,String.raw`La serie de \(\cos x\) usa potencias pares.`,String.raw`\(\cos x=1-x^2/2!+x^4/4!-\cdots\).`),
    q('P15-04','t15','Taylor',String.raw`Escribe el polinomio de Maclaurin de grado \(3\) para \(\ln(1+x)\).`,String.raw`\(x-\frac{x^2}{2}+\frac{x^3}{3}\)`,String.raw`La serie alterna signos y empieza en \(x\).`,String.raw`\(\ln(1+x)=x-x^2/2+x^3/3-\cdots\).`),
    q('P15-05','t15','Taylor',String.raw`Escribe el polinomio de Maclaurin de grado \(4\) para \(\frac{1}{1-x}\).`,String.raw`\(1+x+x^2+x^3+x^4\)`,String.raw`Es la serie geométrica con razón \(x\).`,String.raw`\(\frac{1}{1-x}=1+x+x^2+x^3+x^4+\cdots\).`),
    q('P15-06','t15','Taylor',String.raw`Polinomio de Taylor de grado \(2\) de \(e^x\) alrededor de \(a=1\).`,String.raw`\(e\left[1+(x-1)+\frac{(x-1)^2}{2}\right]\)`,String.raw`Evalúa \(e^x\), \((e^x)'\) y \((e^x)''\) en \(1\).`,String.raw`Todas las derivadas en \(1\) valen \(e\).`),
    q('P15-07','t15','Conceptual',String.raw`La serie de Maclaurin es un caso particular de Taylor con centro:`,String.raw`\(a=0\)`,String.raw`Maclaurin significa Taylor alrededor del origen.`,String.raw`Una serie de Maclaurin usa potencias de \(x\), es decir \((x-0)^n\).`,5),
    q('P15-08','t15','Fórmula',String.raw`En la serie de Taylor, el coeficiente de \((x-a)^n\) es:`,String.raw`\(\frac{f^{(n)}(a)}{n!}\)`,String.raw`Recuerda la fórmula general del polinomio de Taylor.`,String.raw`El término general es \(\frac{f^{(n)}(a)}{n!}(x-a)^n\).`,8),
    q('P15-09','t15','Taylor',String.raw`Taylor de grado \(2\) de \(f(x)=x^2\) alrededor de \(a=1\).`,String.raw`\(1+2(x-1)+(x-1)^2\)`,String.raw`Calcula \(f(1)\), \(f'(1)\), \(f''(1)\).`,String.raw`\(f(1)=1\), \(f'(1)=2\), \(f''(1)=2\), entonces el término cuadrático es \((x-1)^2\).`),
    q('P15-10','t15','Taylor',String.raw`Maclaurin de grado \(3\) para \(\sqrt{1+x}\).`,String.raw`\(1+\frac{x}{2}-\frac{x^2}{8}+\frac{x^3}{16}\)`,String.raw`Usa la serie binomial \((1+x)^\alpha\).`,String.raw`Con \(\alpha=1/2\), los coeficientes son \(1,1/2,-1/8,1/16\).`),
    q('P15-11','t15','Taylor',String.raw`Taylor de grado \(2\) de \(\ln x\) alrededor de \(a=1\).`,String.raw`\((x-1)-\frac{(x-1)^2}{2}\)`,String.raw`Usa \(\ln(1+h)=h-h^2/2+\cdots\).`,String.raw`Tomando \(h=x-1\), queda \(\ln x=(x-1)-(x-1)^2/2+\cdots\).`),
    q('P15-12','t15','Fórmula',String.raw`El residuo de Lagrange para Taylor de grado \(n\) tiene la forma:`,String.raw`\(R_n(x)=\frac{f^{(n+1)}(\xi)}{(n+1)!}(x-a)^{n+1}\)`,String.raw`Aparece una derivada de orden \(n+1\) en un punto intermedio.`,String.raw`Para algún \(\xi\) entre \(a\) y \(x\), se tiene esa expresión del error.`,10),
    q('P15-13','t15','Taylor',String.raw`Maclaurin de grado \(4\) para \(\frac{1}{1+x}\).`,String.raw`\(1-x+x^2-x^3+x^4\)`,String.raw`Usa la geométrica con razón \(-x\).`,String.raw`\(\frac{1}{1+x}=1-x+x^2-x^3+x^4-\cdots\).`),
    q('P15-14','t15','Taylor',String.raw`Maclaurin de grado \(3\) para \(e^{-x}\).`,String.raw`\(1-x+\frac{x^2}{2}-\frac{x^3}{6}\)`,String.raw`Sustituye \(-x\) en la serie de \(e^x\).`,String.raw`\(e^{-x}=1-x+x^2/2-x^3/6+\cdots\).`),
    q('P15-15','t15','Taylor',String.raw`Si \(f(0)=2\), \(f'(0)=-1\), \(f''(0)=6\), el Taylor de grado \(2\) en \(0\) es:`,String.raw`\(2-x+3x^2\)`,String.raw`El término cuadrático usa \(f''(0)/2!\).`,String.raw`\(2+(-1)x+6x^2/2=2-x+3x^2\).`),
    q('P15-16','t15','V/F',String.raw`Verdadero o falso: todo polinomio coincide exactamente con su serie de Taylor desde cierto grado.`,String.raw`Verdadero: Taylor exacto para polinomios`,String.raw`Las derivadas altas de un polinomio se vuelven cero.`,String.raw`Si el grado del Taylor alcanza el grado del polinomio, la igualdad es exacta.`,7),
    q('P15-17','t15','Conceptual',String.raw`¿Qué información necesita Taylor para aproximar una función cerca de \(a\)?`,String.raw`Derivadas en el centro`,String.raw`Piensa en pendiente, curvatura y derivadas de orden superior.`,String.raw`Taylor usa \(f(a),f'(a),f''(a),\ldots\) para construir la aproximación.`,6),
    q('P15-18','t15','V/F',String.raw`Verdadero o falso: el polinomio de Taylor de grado \(1\) es la aproximación lineal.`,String.raw`Verdadero: grado 1 es linealización`,String.raw`El término de grado uno usa la recta tangente.`,String.raw`\(P_1(x)=f(a)+f'(a)(x-a)\).`,5),

    q('P16-01','t16','Aproximación',String.raw`Usa \(e^x\approx 1+x+\frac{x^2}{2}\) para aproximar \(e^{0.1}\).`,String.raw`\(1.105\)`,String.raw`Sustituye \(x=0.1\).`,String.raw`\(1+0.1+0.1^2/2=1.105\).`),
    q('P16-02','t16','Aproximación',String.raw`Aproxima \(\sin(0.2)\) con \(x-\frac{x^3}{6}\).`,String.raw`\(0.1987\) aprox.`,String.raw`Calcula \(0.2-0.2^3/6\).`,String.raw`\(0.2-0.008/6=0.198666\ldots\).`),
    q('P16-03','t16','Aproximación',String.raw`Aproxima \(\cos(0.1)\) usando \(1-\frac{x^2}{2}\).`,String.raw`\(0.995\)`,String.raw`El cuadrado de \(0.1\) es \(0.01\).`,String.raw`\(1-0.01/2=0.995\).`),
    q('P16-04','t16','Aproximación',String.raw`Aproxima \(\ln(1.1)\) usando \(x-\frac{x^2}{2}\) con \(x=0.1\).`,String.raw`\(0.095\)`,String.raw`Usa la serie de \(\ln(1+x)\).`,String.raw`\(0.1-0.1^2/2=0.095\).`),
    q('P16-05','t16','Aproximación',String.raw`Aproxima \(\sqrt{1.04}\) con la linealización \(\sqrt{1+x}\approx1+\frac{x}{2}\).`,String.raw`\(1.02\)`,String.raw`Aquí \(x=0.04\).`,String.raw`\(1+0.04/2=1.02\).`),
    q('P16-06','t16','Aproximación',String.raw`Usa cinco términos de la geométrica para aproximar \(\frac{1}{1-0.2}\): \(1+x+x^2+x^3+x^4\).`,String.raw`\(1.2496\)`,String.raw`Suma \(1+0.2+0.04+0.008+0.0016\).`,String.raw`La suma de cinco términos es \(1.2496\), muy cercana a \(1.25\).`),
    q('P16-07','t16','Aproximación',String.raw`Aproxima \(e^{-0.2}\) usando \(1-x+\frac{x^2}{2}\) con \(x=0.2\).`,String.raw`\(0.82\)`,String.raw`Calcula \(1-0.2+0.2^2/2\).`,String.raw`\(1-0.2+0.02=0.82\).`),
    q('P16-08','t16','Aproximación',String.raw`Aproxima \(\sin(0.1)\) con \(x-\frac{x^3}{6}\).`,String.raw`\(0.09983\) aprox.`,String.raw`\(0.1^3=0.001\).`,String.raw`\(0.1-0.001/6=0.099833\ldots\).`),
    q('P16-09','t16','Aplicación',String.raw`Usa \(e^{-x^2}\approx1-x^2\) para aproximar \[\int_0^{0.2}e^{-x^2}\,dx.\]`,String.raw`\(0.1973\) aprox.`,String.raw`Integra \(1-x^2\).`,String.raw`\(\int_0^{0.2}(1-x^2)dx=0.2-0.2^3/3=0.19733\ldots\).`),
    q('P16-10','t16','Aproximación',String.raw`Usa aproximación lineal para \((1.02)^5=(1+0.02)^5\).`,String.raw`\(1.10\) aprox.`,String.raw`Usa \((1+x)^5\approx 1+5x\).`,String.raw`\(1+5(0.02)=1.10\).`),
    q('P16-11','t16','Error',String.raw`Para una serie alternante con términos decrecientes, el error al truncar se acota por:`,String.raw`El primer término omitido`,String.raw`Es el criterio de estimación para series alternantes.`,String.raw`El error absoluto no supera el tamaño del primer término que no se incluye.`,8),
    q('P16-12','t16','Conceptual',String.raw`Para aproximar una función cerca de \(x=3\), conviene elegir un centro de Taylor:`,String.raw`Cercano a \(3\)`,String.raw`Taylor funciona mejor cerca del centro.`,String.raw`Mientras más cerca esté \(x\) del centro, normalmente menor será el error.`,5),
    q('P16-13','t16','Conceptual',String.raw`Una aproximación de Taylor suele ser más precisa cuando:`,String.raw`\(x\) está cerca del centro`,String.raw`Piensa en el tamaño de \((x-a)^n\).`,String.raw`Si \(|x-a|\) es pequeño, los términos de orden alto pesan menos.`,5),
    q('P16-14','t16','Error',String.raw`Para aproximar \(e^x\) en \(0\) con grado \(n\), una forma del error de Lagrange involucra:`,String.raw`\(\frac{e^{\xi}|x|^{n+1}}{(n+1)!}\)`,String.raw`La derivada de orden \(n+1\) de \(e^x\) sigue siendo \(e^x\).`,String.raw`El residuo contiene \(f^{(n+1)}(\xi)x^{n+1}/(n+1)!\).`,10),
    q('P16-15','t16','Aproximación',String.raw`Aproxima \(\ln(0.9)\) usando \(\ln(1+x)\approx x-\frac{x^2}{2}\).`,String.raw`\(-0.105\)`,String.raw`Aquí \(x=-0.1\).`,String.raw`\(-0.1-0.1^2/2=-0.105\).`),
    q('P16-16','t16','Aproximación',String.raw`Aproxima \(e^{0.05}\) con \(1+x+\frac{x^2}{2}\).`,String.raw`\(1.05125\)`,String.raw`Calcula \(1+0.05+0.05^2/2\).`,String.raw`\(1+0.05+0.00125=1.05125\).`),
    q('P16-17','t16','Aplicación',String.raw`Si una calculadora no está disponible, Taylor sirve principalmente para:`,String.raw`Aproximar valores de funciones`,String.raw`La idea es reemplazar una función por un polinomio sencillo.`,String.raw`Los polinomios de Taylor permiten calcular valores aproximados con sumas, productos y potencias.`,5),
    q('P16-18','t16','V/F',String.raw`Verdadero o falso: agregar más términos de Taylor siempre mejora la aproximación en cualquier punto, sin importar el radio de convergencia.`,String.raw`Falso: importa el radio de convergencia`,String.raw`Una serie puede no converger lejos del centro.`,String.raw`Más términos ayudan dentro del intervalo de convergencia y bajo condiciones adecuadas; fuera de él no garantizan mejora.`,8)
  ];
}

function validTeacherPassword(value){
  // Validación docente privada.
  // No mostrar pistas de la clave en la interfaz del estudiante.
  const raw = String(value || '').trim();
  const normalized = raw.replace(/\s+/g,'');
  const d = new Date();
  const hh = String(d.getHours()).padStart(2,'0');
  const mm = String(d.getMinutes()).padStart(2,'0');
  const k1 = `${hh}${mm}`;
  const k2 = `${hh}:${mm}`;
  return normalized === k1 || normalized === k2;
}

function setupTopics(){
  const wrap = $('topicChoices');
  wrap.innerHTML = Object.entries(TOPICS).map(([key,t]) => `
    <label class="topic-choice">
      <input type="checkbox" value="${key}" checked />
      <span><b>Semana ${t.week}: ${escapeHtml(t.title)}</b><span>${escapeHtml(t.date)}</span></span>
    </label>
  `).join('');
}

function setupPlayerInputs(){
  const count = Number($('playerCount').value || 1);
  const wrap = $('playersConfig');
  wrap.innerHTML = '';
  for(let i=0;i<count;i++){
    const row = document.createElement('div');
    row.className = 'player-row';
    row.innerHTML = `<div class="avatar-dot" style="background:${AVATAR_COLORS[i]}">${AVATARS[i]}</div><input id="playerName${i}" value="Jugador ${i+1}" />`;
    wrap.appendChild(row);
  }
}

function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  if($(id)) $(id).classList.add('active');
  $('gameScreen').classList.toggle('hidden', id !== 'gameScreen');
  scheduleLayoutFit();
  setTimeout(scheduleLayoutFit,120);
}

function generateCardForPlayer(pool){
  // Cartón activo 3D optimizado:
  // - Cada casilla visual muestra solo un símbolo.
  // - Cada símbolo contiene exactamente 6 posibles respuestas.
  // - El cartón NO contiene necesariamente todas las preguntas del banco.
  //   Por eso algunas balotas pueden no estar en el cartón y el estudiante
  //   debe usar el botón “No está la pregunta en mi cartón”.
  const cells = [];
  const shuffledPool = shuffle(pool);
  const cardQuestionPool = shuffledPool.slice(0, Math.min(25, shuffledPool.length));
  const localOptionPool = cardQuestionPool.length >= 6 ? cardQuestionPool : shuffledPool;
  function sixOptions(primary){
    const others = shuffle(localOptionPool.filter(item => item.id !== primary.id));
    const chosen = [primary];
    let cursor = 0;
    while(chosen.length < 6 && others.length){
      chosen.push(others[cursor % others.length]);
      cursor++;
    }
    while(chosen.length < 6){ chosen.push(primary); }
    return shuffle(chosen);
  }
  for(let i=0;i<25;i++){
    const primary = cardQuestionPool[i % cardQuestionPool.length];
    const chosen = sixOptions(primary);
    const symbol = CELL_SYMBOLS[(i + Math.floor(Math.random()*CELL_SYMBOLS.length)) % CELL_SYMBOLS.length];
    cells.push({
      free:false,
      symbol,
      label: primary ? primary.type : 'Pregunta',
      primaryQuestionId: primary.id,
      answerIds: chosen.map(g=>g.id),
      answers: chosen.map(g=>g.answer),
      questionSummaries: chosen.map(g=>({id:g.id, type:g.type, topic:g.topic, week:g.week, answer:g.answer})),
      marked:false,
      revealed:false,
      lastWrong:false
    });
  }
  cells.cardQuestionIds = new Set(cardQuestionPool.map(q=>q.id));
  return cells;
}

function patternMissions(){
  // Cada misión muestra 3 figuras posibles:
  // - 1 figura mayor de 8 balotas.
  // - 2 figuras alternativas de 7 balotas.
  // La meta real es completar la figura de 8 y una de las figuras de 7.
  // Así, entre las dos figuras logradas se obtienen 15 balotas del cartón.
  return [
    {
      key:'mission-crown',
      name:'Corona y diagonales',
      patterns:[
        {key:'crown-8',kind:'major8',name:'Corona superior · 8 balotas',points:1,cells:[0,1,2,3,4,6,8,12]},
        {key:'diag-left-7',kind:'minor7',name:'Diagonal izquierda · 7 balotas',points:1,cells:[0,6,12,18,24,10,20]},
        {key:'diag-right-7',kind:'minor7',name:'Diagonal derecha · 7 balotas',points:1,cells:[4,8,12,16,20,14,24]}
      ]
    },
    {
      key:'mission-bridge',
      name:'Puente central y columnas',
      patterns:[
        {key:'bridge-8',kind:'major8',name:'Puente central · 8 balotas',points:1,cells:[5,6,7,8,9,12,17,22]},
        {key:'col-b-7',kind:'minor7',name:'Columna B ampliada · 7 balotas',points:1,cells:[0,5,10,15,20,11,21]},
        {key:'col-o-7',kind:'minor7',name:'Columna O ampliada · 7 balotas',points:1,cells:[4,9,14,19,24,13,23]}
      ]
    },
    {
      key:'mission-house',
      name:'Casa matemática',
      patterns:[
        {key:'roof-8',kind:'major8',name:'Techo y centro · 8 balotas',points:1,cells:[2,6,8,10,12,14,16,18]},
        {key:'wall-left-7',kind:'minor7',name:'Pared izquierda · 7 balotas',points:1,cells:[0,5,10,15,20,21,22]},
        {key:'wall-right-7',kind:'minor7',name:'Pared derecha · 7 balotas',points:1,cells:[4,9,14,19,24,23,22]}
      ]
    },
    {
      key:'mission-xgate',
      name:'Portal X',
      patterns:[
        {key:'x-8',kind:'major8',name:'X central · 8 balotas',points:1,cells:[0,4,6,8,12,16,18,20]},
        {key:'gate-top-7',kind:'minor7',name:'Puerta superior · 7 balotas',points:1,cells:[0,1,2,3,4,7,12]},
        {key:'gate-bottom-7',kind:'minor7',name:'Puerta inferior · 7 balotas',points:1,cells:[20,21,22,23,24,17,12]}
      ]
    }
  ];
}

function pickObjectivePatterns(){
  const mission = sample(patternMissions(),1)[0];
  return mission.patterns.map(p=>({...p, mission:mission.name}));
}

function startGame(){
  const chosen = [...document.querySelectorAll('#topicChoices input:checked')].map(x=>x.value);
  if(!chosen.length){ alert('Selecciona al menos un tema.'); return; }
  state.selectedTopics = chosen;
  state.level = $('levelSelect').value;
  state.timePerBall = Number($('timeSelect').value || 60);
  const fullBank = buildQuestionBank();
  state.questionBank = fullBank.filter(q=>chosen.includes(q.topicKey));
  if(state.questionBank.length < 12){ alert('Se necesitan al menos 12 preguntas para generar el cartón 3D.'); return; }
  state.selectedPatterns = pickObjectivePatterns();
  state.currentCandidateIndices = [];
  state.correctCellIndex = null;
  const count = Number($('playerCount').value || 1);
  state.players = [];
  for(let i=0;i<count;i++){
    const name = ($(`playerName${i}`)?.value || `Jugador ${i+1}`).trim() || `Jugador ${i+1}`;
    state.players.push({
      id:i, name, avatar:AVATARS[i], color:AVATAR_COLORS[i], card:generateCardForPlayer(state.questionBank),
      score:0, hits:0, misses:0, totalQuestions:0, fastVoids:0, patterns:new Set(), objectiveCompleted:false, objectiveBonus:false, responses:[]
    });
  }
  state.currentPlayerIndex = 0;
  state.usedQuestionIds = new Set();
  state.currentQuestion = null;
  state.ballNumber = 0;
  state.waitingForContinue = false;
  state.securityEvents = [];
  state.securityLocked = false;
  state.securityLockReason = '';
  state.securityTimerWasRunning = false;
  state.securityGlobalWasRunning = false;
  state.pauseEvents = [];
  state.timerPaused = false;
  state.activeCellIndex = null;
  state.currentCandidateIndices = [];
  state.correctCellIndex = null;
  state.voided = false;
  state.voidReason = '';
  state.started = true;
  state.securityArmed = true;
  state.gameStartedAt = new Date();
  state.gameEndedAt = null;
  state.globalTimeLeft = state.gameDurationSeconds;
  stopGlobalTimer();
  startGlobalTimer();
  $('activeTopics').textContent = chosen.map(k=>TOPICS[k].title).join(' · ');
  showScreen('gameScreen');
  updateViewportVars();
  requestFullscreenSoft();
  renderAll();
  drawWelcome();
  scheduleLayoutFit();
  setTimeout(scheduleLayoutFit,250);
}

function drawWelcome(){
  $('currentBall').textContent = '?';
  $('ballCaption').textContent = 'Presiona “Sacar balota”';
  $('questionMeta').textContent = 'Balota matemática';
  $('questionTitle').textContent = 'Pregunta de bingo';
  $('questionType').textContent = '---';
  $('questionPrompt').innerHTML = 'Saca una balota para iniciar. Cuando aparezca la pregunta, brillarán exactamente 5 símbolos candidatos del cartón. Revisa solo esos 5; cada uno tiene 6 respuestas internas. Elige una sola respuesta o usa el botón “No está la pregunta en mi cartón”.';
  $('hintBox').classList.add('hidden');
  $('feedbackBox').classList.add('hidden');
  $('timerText').textContent = '--';
  $('timerFill').style.width = '0%';
  $('drawBallBtn').disabled = false;
  $('noCardBtn').disabled = true;
  $('noCardBtn').classList.add('hidden');
  $('hintBtn').disabled = true;
  $('pauseTimeBtn').disabled = true;
  $('pauseTimeBtn').textContent = '⏸ Detener tiempo para pensar';
  $('continueBtn').classList.add('hidden');
}

function activePlayer(){ return state.players[state.currentPlayerIndex]; }

function questionsInCard(player){
  const ids = new Set();
  player.card.forEach(c=>{
    if(Array.isArray(c.answerIds)) c.answerIds.forEach(id=>ids.add(id));
  });
  return ids;
}

function chooseQuestionForPlayer(player){
  const cardIds = questionsInCard(player);
  const availableCells = player.card
    .map((cell,index)=>({cell,index}))
    .filter(({cell}) => !cell.free && !cell.marked && cell.primaryQuestionId);
  const presentQuestions = availableCells
    .map(({cell})=>state.questionBank.find(q=>q.id === cell.primaryQuestionId))
    .filter(Boolean)
    .filter(q=>!state.usedQuestionIds.has(q.id));
  const absentQuestions = state.questionBank
    .filter(q=>!cardIds.has(q.id) && !state.usedQuestionIds.has(q.id));

  const canAskAbsent = absentQuestions.length > 0;
  const canAskPresent = presentQuestions.length > 0;
  const askAbsent = canAskAbsent && (!canAskPresent || Math.random() < 0.25);

  if(askAbsent){
    state.currentQuestionInCard = false;
    return sample(absentQuestions,1)[0];
  }
  if(canAskPresent){
    state.currentQuestionInCard = true;
    return sample(presentQuestions,1)[0];
  }
  if(canAskAbsent){
    state.currentQuestionInCard = false;
    return sample(absentQuestions,1)[0];
  }
  return null;
}

function buildCandidateIndices(player, qn){
  const exactCells = player.card
    .map((cell,index)=>({cell,index}))
    .filter(({cell}) => !cell.free && !cell.marked && cell.answerIds.includes(qn.id));

  if(!exactCells.length){
    state.correctCellIndex = null;
    const available = player.card
      .map((cell,index)=>({cell,index}))
      .filter(({cell}) => !cell.free && !cell.marked);
    const all = sample(available,5).map(d=>d.index);
    state.currentCandidateIndices = all;
    state.currentQuestionInCard = false;
    return all;
  }

  const exact = sample(exactCells,1)[0];
  state.correctCellIndex = exact.index;
  state.currentQuestionInCard = true;
  const safeDecoys = player.card
    .map((cell,index)=>({cell,index}))
    .filter(({cell,index}) => index !== exact.index && !cell.free && !cell.marked && !cell.answerIds.includes(qn.id));
  const fallbackDecoys = player.card
    .map((cell,index)=>({cell,index}))
    .filter(({cell,index}) => index !== exact.index && !cell.free && !cell.marked && !safeDecoys.some(d=>d.index===index));
  const decoys = sample(safeDecoys,4);
  if(decoys.length < 4){
    decoys.push(...sample(fallbackDecoys,4-decoys.length));
  }
  const all = shuffle([exact.index, ...decoys.map(d=>d.index)]).slice(0,5);
  state.currentCandidateIndices = all;
  return all;
}

function drawBall(){
  if(requireFullscreenForAction()) return;
  if(state.voided || state.waitingForContinue) return;
  const player = activePlayer();
  const qn = chooseQuestionForPlayer(player);
  if(!qn){ finishGame(); return; }
  state.currentQuestion = qn;
  state.currentStart = Date.now();
  state.timeLeft = state.timePerBall;
  state.timerPaused = false;
  state.ballNumber += 1;
  state.usedQuestionIds.add(qn.id);
  buildCandidateIndices(player, qn);
  state.waitingForContinue = false;
  const ballCode = LETTERS[(state.ballNumber-1)%5] + state.ballNumber;
  $('currentBall').textContent = ballCode;
  $('currentBall').classList.remove('spin');
  void $('currentBall').offsetWidth;
  $('currentBall').classList.add('spin');
  $('ballCaption').textContent = `${qn.type} · Semana ${qn.week}`;
  $('questionMeta').textContent = `Semana ${qn.week} · ${qn.topic}`;
  $('questionTitle').textContent = `Balota ${ballCode}`;
  $('questionType').textContent = qn.type;
  $('questionPrompt').innerHTML = qn.prompt + `<div class="candidate-note">Brillan 5 símbolos candidatos. Puede suceder que la respuesta no esté en el cartón activo.</div>`;
  $('hintBox').classList.add('hidden');
  $('feedbackBox').classList.add('hidden');
  $('feedbackBox').className = 'feedback-box hidden';
  $('drawBallBtn').disabled = true;
  $('noCardBtn').disabled = false;
  $('noCardBtn').classList.remove('hidden');
  $('hintBtn').disabled = state.level === 'examen';
  $('pauseTimeBtn').disabled = false;
  $('pauseTimeBtn').textContent = '⏸ Detener tiempo para pensar';
  $('continueBtn').classList.add('hidden');
  updateTimerUI();
  startTimer();
  renderHistory();
  renderCard();
  typeset();
  scheduleLayoutFit();
  beep(740,.08);
}

function startGlobalTimer(){
  stopGlobalTimer();
  state.globalTimer = setInterval(()=>{
    if(state.voided || !state.started) return;
    state.globalTimeLeft -= 1;
    updateGlobalTimerUI();
    if(state.globalTimeLeft <= 0){
      finishGame();
    }
  },1000);
  updateGlobalTimerUI();
}
function stopGlobalTimer(){ clearInterval(state.globalTimer); state.globalTimer = null; }
function formatClockSeconds(total){
  const s = Math.max(0, Math.floor(total));
  const h = Math.floor(s/3600);
  const m = Math.floor((s%3600)/60);
  const sec = s%60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}
function updateGlobalTimerUI(){
  const el = $('globalTimerText');
  if(el) el.textContent = formatClockSeconds(state.globalTimeLeft);
}

function startTimer(){
  clearInterval(state.timer);
  if(state.timerPaused) return;
  state.timer = setInterval(()=>{
    state.timeLeft -= 1;
    updateTimerUI();
    if(state.timeLeft <= 0){ handleTimeout(); }
  },1000);
}
function stopTimer(){ clearInterval(state.timer); state.timer = null; }
function updateTimerUI(){
  const pct = Math.max(0,Math.min(100,(state.timeLeft/state.timePerBall)*100));
  $('timerText').textContent = state.currentQuestion ? (state.timerPaused ? `Pausado · ${state.timeLeft}s` : `${state.timeLeft}s`) : '--';
  $('timerFill').style.width = `${pct}%`;
}

function togglePauseTime(){
  if(!state.currentQuestion || state.waitingForContinue || state.voided) return;
  if(!state.timerPaused){
    state.timerPaused = true;
    stopTimer();
    $('pauseTimeBtn').textContent = '▶ Reanudar tiempo';
    state.pauseEvents.push({time:nowStamp(), ball:LETTERS[(state.ballNumber-1)%5] + state.ballNumber, player:activePlayer().name, action:'Tiempo detenido para pensar'});
    showFeedback(true, '⏸ Tiempo detenido. Puedes pensar sin que el contador avance. Cuando quieras continuar, presiona <b>Reanudar tiempo</b>.');
  }else{
    state.timerPaused = false;
    $('pauseTimeBtn').textContent = '⏸ Detener tiempo para pensar';
    state.pauseEvents.push({time:nowStamp(), ball:LETTERS[(state.ballNumber-1)%5] + state.ballNumber, player:activePlayer().name, action:'Tiempo reanudado'});
    if($('feedbackBox').textContent.includes('Tiempo detenido')) $('feedbackBox').classList.add('hidden');
    startTimer();
  }
  updateTimerUI();
}

function questionIsCalculation(qn){
  return ['Cálculo','Radio','Intervalo','Derivación','Coeficiente','Taylor','Aproximación','Aplicación','Error'].includes(qn.type);
}

function elapsedSeconds(){ return (Date.now() - state.currentStart)/1000; }

function handleCardClick(index){
  if(requireFullscreenForAction()) return;
  const player = activePlayer();
  if(!player || state.voided) return;
  const cell = player.card[index];
  if(!cell || cell.free || cell.marked) return;
  if(state.currentQuestion){
    if(!state.currentCandidateIndices.includes(index)){
      showFeedback(false, 'Esa casilla no es una de las 5 candidatas de esta balota. Para responder más rápido, revisa únicamente los símbolos que están brillando.');
      return;
    }
  }
  openCellModal(index);
}

function openCellModal(index){
  const player = activePlayer();
  const cell = player?.card[index];
  if(!cell) return;
  state.activeCellIndex = index;
  cell.revealed = true;
  cell.lastWrong = false;
  const code = LETTERS[index%5] + (Math.floor(index/5)+1);
  const candidate = !!(state.currentQuestion && state.currentCandidateIndices.includes(index) && !cell.marked);
  const answerButtons = cell.answers.map((a,i)=>{
    return `<li>
      <button class="answer-choice" data-answer-index="${i}" ${!state.currentQuestion || state.waitingForContinue || cell.marked || !candidate ? 'disabled' : ''}>
        <span class="answer-index">${i+1}</span><span class="latex">${a}</span>
      </button>
    </li>`;
  }).join('');
  const topics = cell.questionSummaries.map((q,i)=>`<span>${i+1}. Semana ${q.week} · ${escapeHtml(q.type)}</span>`).join('');
  $('cellModalContent').innerHTML = `
    <div class="cell-reveal-card ${candidate?'match':'nomatch'}">
      <div class="big-symbol">${escapeHtml(cell.symbol)}</div>
      <div>
        <div class="eyebrow">Casilla ${code} · Cartón de ${escapeHtml(player.name)}</div>
        <h3>${candidate ? 'Símbolo candidato de esta balota' : 'Símbolo revelado'}</h3>
        <p>${state.currentQuestion ? 'Esta es una de las 5 casillas candidatas. Revisa sus 6 respuestas y elige solo una. Si corresponde a la balota activa, la casilla quedará brillante y ganada.' : 'Estas son las 6 respuestas que viven dentro de este símbolo 3D.'}</p>
      </div>
    </div>
    <h3>Elige una de las 6 respuestas del símbolo</h3>
    <ul class="answer-list answer-choice-list">${answerButtons}</ul>
    <div class="cell-topic-tags">${topics}</div>
    ${state.currentQuestion ? `<div class="current-ball-note"><b>Balota activa:</b> <span class="latex">${state.currentQuestion.prompt}</span></div>` : ''}
  `;
  $('markCellBtn').disabled = true;
  $('markCellBtn').textContent = state.currentQuestion ? 'Elige una respuesta arriba' : 'Sin balota activa';
  $('cellModal').classList.remove('hidden');
  $('cellModalContent').querySelectorAll('.answer-choice').forEach(btn=>{
    btn.addEventListener('click',()=>selectCellAnswer(index, Number(btn.dataset.answerIndex)));
  });
  renderCard();
  typeset();
}

function closeCellModal(){
  $('cellModal').classList.add('hidden');
}

function markActiveCell(){
  // En esta versión el estudiante no marca directamente la casilla:
  // debe escoger una sola de las 6 respuestas posibles.
  return;
}

function selectCellAnswer(index, answerIndex){
  if(requireFullscreenForAction()) return;
  if(!state.currentQuestion || state.waitingForContinue || state.voided) return;
  const player = activePlayer();
  const cell = player.card[index];
  if(!cell || cell.marked) return;
  if(!state.currentCandidateIndices.includes(index)) return;
  // Se permite responder en menos de 15 segundos.
  // El tiempo solo queda registrado en el informe; nunca anula el quiz.
  const chosen = cell.answers[answerIndex];
  const chosenId = cell.answerIds[answerIndex];
  const isCorrect = chosenId === state.currentQuestion.id && chosen === state.currentQuestion.answer;
  if(isCorrect){
    cell.marked = true;
    cell.claimedQuestionId = state.currentQuestion.id;
    cell.claimedBall = LETTERS[(state.ballNumber-1)%5] + state.ballNumber;
    player.hits += 1;
    player.score = player.hits;
    player.responses.push(responseRecord('Correcta', chosen, 1));
    showFeedback(true, `¡Correcto! Elegiste una de las 6 respuestas del símbolo <b>${escapeHtml(cell.symbol)}</b>. La balota del cartón queda brillante y conseguida. +1 acierto.<br><br><b>Respuesta:</b> ${state.currentQuestion.answer}<br><br><b>Explicación:</b> ${state.currentQuestion.explanation}`);
    const awards = awardPatterns(player);
    if(awards.length){
      showFeedback(true, `¡Correcto! La balota del cartón quedó brillante. +1 acierto.<br><br><b>Figuras completadas:</b> ${awards.map(a=>`${a.name} (+1 unidad)`).join(', ')}.<br><br>${player.objectiveCompleted ? '<b>Meta lograda:</b> completaste 2 de las 3 figuras objetivo. ' : ''}<br><b>Explicación:</b> ${state.currentQuestion.explanation}`);
      launchConfetti();
      beep(980,.13); setTimeout(()=>beep(1240,.13),120);
    }else{
      beep(900,.1);
    }
  }else{
    cell.lastWrong = true;
    player.misses += 1;
    player.responses.push(responseRecord('Incorrecta', chosen || 'Respuesta del símbolo', 0));
    showFeedback(false, `Fallaste: esa respuesta pertenece al símbolo, pero no corresponde a la balota activa. La balota del cartón no brilla ni se consigue y se agrega un error.<br><br><b>Respuesta correcta:</b> ${state.currentQuestion.answer}<br><br><b>Explicación:</b> ${state.currentQuestion.explanation}`);
    beep(220,.14); vibrate(120);
  }
  closeCellModal();
  endQuestionTurn();
}

function handleNoCard(){
  if(requireFullscreenForAction()) return;
  if(!state.currentQuestion || state.waitingForContinue || state.voided) return;
  // Se permite usar “No está en mi cartón” en menos de 15 segundos.
  // El tiempo solo queda registrado en el informe; nunca anula el quiz.
  const player = activePlayer();
  const exists = player.card.some(c=>!c.free && !c.marked && Array.isArray(c.answerIds) && c.answerIds.includes(state.currentQuestion.id));
  if(!exists){
    player.hits += 1;
    player.score = player.hits;
    player.responses.push(responseRecord('Correcta: no estaba', 'No está en mi cartón', 1));
    showFeedback(true, `Correcto: esta respuesta no estaba disponible en tu cartón activo. +1 acierto.<br><br><b>Respuesta de la balota:</b> ${state.currentQuestion.answer}<br><br><b>Explicación:</b> ${state.currentQuestion.explanation}`);
    beep(760,.1);
  }else{
    player.misses += 1;
    player.responses.push(responseRecord('Incorrecta: sí estaba', 'No está en mi cartón', 0));
    showFeedback(false, `Sí estaba en tu cartón. Se agrega un error.<br><br><b>Respuesta correcta:</b> ${state.currentQuestion.answer}<br><br><b>Explicación:</b> ${state.currentQuestion.explanation}`);
    beep(220,.14); vibrate(120);
  }
  endQuestionTurn();
}

function responseRecord(result, chosen, points){
  return {
    time: nowStamp(), ball: LETTERS[(state.ballNumber-1)%5] + state.ballNumber,
    questionId: state.currentQuestion.id,
    topic: state.currentQuestion.topic,
    type: state.currentQuestion.type,
    prompt: state.currentQuestion.prompt.replace(/<[^>]+>/g,''),
    correctAnswer: state.currentQuestion.answer,
    chosen, result, points,
    elapsed: Number(elapsedSeconds().toFixed(1))
  };
}

function handleTimeout(){
  if(!state.currentQuestion || state.waitingForContinue) return;
  stopTimer();
  const player = activePlayer();
  player.misses += 1;
  player.responses.push(responseRecord('Sin respuesta por tiempo', 'Tiempo agotado', 0));
  showFeedback(false, `Tiempo agotado. No se marca casilla.<br><br><b>Respuesta correcta:</b> ${state.currentQuestion.answer}<br><br><b>Explicación:</b> ${state.currentQuestion.explanation}`);
  endQuestionTurn(false);
  beep(180,.2); vibrate(160);
}

function showFeedback(good, html){
  const box = $('feedbackBox');
  box.className = `feedback-box ${good ? 'good' : 'bad'}`;
  box.innerHTML = html;
  typeset();
}

function endQuestionTurn(stop=true){
  if(stop) stopTimer();
  const p = activePlayer();
  if(p && state.currentQuestion && !state.waitingForContinue){ p.totalQuestions = (p.totalQuestions || 0) + 1; }
  state.waitingForContinue = true;
  $('drawBallBtn').disabled = true;
  $('noCardBtn').disabled = true;
  $('noCardBtn').classList.add('hidden');
  $('hintBtn').disabled = true;
  $('pauseTimeBtn').disabled = true;
  $('pauseTimeBtn').textContent = '⏸ Detener tiempo para pensar';
  $('continueBtn').classList.remove('hidden');
  renderAll();
}

function continueTurn(){
  if(requireFullscreenForAction()) return;
  if(state.voided) return;
  state.currentQuestion = null;
  state.currentCandidateIndices = [];
  state.correctCellIndex = null;
  state.waitingForContinue = false;
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  drawWelcome();
  renderAll();
}

function showHint(){
  if(requireFullscreenForAction()) return;
  if(!state.currentQuestion || state.level === 'examen') return;
  const box = $('hintBox');
  box.classList.remove('hidden');
  box.innerHTML = `<b>Pista:</b> ${state.currentQuestion.hint}`;
  typeset();
}

function patterns(){
  if(state.selectedPatterns && state.selectedPatterns.length){ return state.selectedPatterns; }
  return [
    {key:'row-top',name:'Fila superior',points:8,cells:[0,1,2,3,4]},
    {key:'row-middle',name:'Fila central',points:8,cells:[10,11,12,13,14]},
    {key:'row-bottom',name:'Fila inferior',points:8,cells:[20,21,22,23,24]}
  ];
}

function awardPatterns(player){
  const awards = [];
  for(const p of patterns()){
    if(player.patterns.has(p.key)) continue;
    const ok = p.cells.every(idx => player.card[idx]?.marked);
    if(ok){
      player.patterns.add(p.key);
      awards.push(p);
      player.responses.push({time:nowStamp(), ball:'FIGURA', topic:'Bingo', type:'Figura objetivo', prompt:p.name, correctAnswer:p.name, chosen:'Figura completada', result:'Unidad de figura', points:1, elapsed:0});
    }
  }
  const completedPatterns = patterns().filter(p=>player.patterns.has(p.key));
  const hasMajor = completedPatterns.some(p=>p.kind === 'major8');
  const hasMinor = completedPatterns.some(p=>p.kind === 'minor7');
  if(hasMajor && hasMinor && !player.objectiveBonus){
    player.objectiveBonus = true;
    player.objectiveCompleted = true;
    player.responses.push({time:nowStamp(), ball:'META', topic:'Bingo', type:'Objetivo', prompt:'Completar 1 figura de 8 y 1 figura de 7', correctAnswer:'15 balotas', chosen:'Meta completada', result:'Premio visual', points:0, elapsed:0});
    awards.push({key:'objective', name:'Meta 15 balotas: 8 + 7', points:0, cells:[]});
  }
  return awards;
}

function renderAll(){ renderPlayers(); renderCard(); renderPatterns(); renderHistory(); renderSecurity(); scheduleLayoutFit(); }
function renderPlayers(){
  const wrap = $('playersPanel');
  wrap.innerHTML = state.players.map((p,i)=>`
    <div class="player-card ${i===state.currentPlayerIndex?'active':''}">
      <div class="avatar-dot" style="background:${p.color}">${p.avatar}</div>
      <div><div class="name">${escapeHtml(p.name)}</div><div class="stats">Aciertos: ${p.hits} · Errores: ${p.misses} · Figuras: ${p.patterns.size}</div></div>
      <div class="mini-score">${gradeForPlayer(p).grade5}</div>
    </div>
  `).join('');
  const p = activePlayer();
  if(p){
    $('turnPlayer').textContent = p.name;
    $('cardTitle').textContent = p.name;
    $('scoreText').textContent = gradeForPlayer(p).grade5;
  }
}

function renderCard(){
  const player = activePlayer();
  if(!player) return;
  const wrap = $('bingoCard');
  const objectiveCells = new Set(patterns().flatMap(p=>p.cells));
  const candidateSet = new Set(state.currentCandidateIndices || []);
  wrap.innerHTML = player.card.map((cell,i)=>{
    const code = LETTERS[i%5] + (Math.floor(i/5)+1);
    const isCandidate = !!(state.currentQuestion && !cell.marked && candidateSet.has(i));
    const inactiveDuringBall = !!(state.currentQuestion && !isCandidate && !cell.marked);
    const inObjective = objectiveCells.has(i);
    return `
    <button class="bingo-cell ${cell.marked?'marked':''} ${cell.revealed?'revealed':''} ${isCandidate?'candidate-five':''} ${inactiveDuringBall?'not-candidate':''} ${inObjective?'objective-cell':''} ${cell.lastWrong?'wrong-pulse':''}" data-cell-index="${i}" ${cell.marked || inactiveDuringBall ? 'disabled' : ''} title="${isCandidate ? 'Una de las 5 casillas candidatas: toca para revisar sus 6 respuestas' : 'Símbolo del cartón'}">
      <span class="cell-number">${code}</span>
      <span class="symbol-face">${escapeHtml(cell.symbol)}</span>
      <span class="symbol-shadow"></span>
      <span class="answer-count">6</span>
      <span class="reveal-dot">${cell.marked ? '✓' : (isCandidate ? '5' : (cell.revealed ? '👁' : '?'))}</span>
    </button>`;
  }).join('');
  wrap.querySelectorAll('.bingo-cell').forEach(btn=>btn.addEventListener('click',()=>handleCardClick(Number(btn.dataset.cellIndex))));
  typeset();
  scheduleLayoutFit();
}

function renderPatterns(){
  const player = activePlayer();
  if(!player) return;
  const wrap = $('patternsPanel');
  const completedPatterns = patterns().filter(p=>player.patterns.has(p.key));
  const hasMajor = completedPatterns.some(p=>p.kind === 'major8');
  const hasMinor = completedPatterns.some(p=>p.kind === 'minor7');
  const mission = patterns()[0]?.mission || 'Misión de bingo';
  wrap.innerHTML = `<div class="objective-summary"><b>${escapeHtml(mission)}</b><br>Meta: completa <b>1 figura de 8 balotas</b> y <b>1 figura de 7 balotas</b>. Entre las dos se logran <b>15 balotas</b> del cartón activo. Cada figura lograda representa <b>1 unidad visual</b> sobre la nota.</div>` + patterns().map(p=>{
    const done = player.patterns.has(p.key);
    const count = p.cells.filter(i=>player.card[i]?.marked).length;
    const cells = Array.from({length:25},(_,i)=>`<i class="${p.cells.includes(i)?'on':''} ${player.card[i]?.marked?'hit':''}"></i>`).join('');
    return `<div class="pattern-item ${done?'done':''}">
      <span>${done?'✓':'○'} ${p.name}<br><small>${count}/${p.cells.length} balotas conseguidas</small><span class="mini-pattern-grid">${cells}</span></span>
      <b>${p.kind === 'major8' ? '8' : '7'}</b>
    </div>`;
  }).join('') + `<div class="objective-status ${hasMajor && hasMinor?'done':''}">${hasMajor && hasMinor?'🏆 Meta completada: 15 balotas':'Meta actual'}: ${hasMajor?'8/8':'0/8'} + ${hasMinor?'7/7':'0/7'}</div>`;
}

function renderHistory(){
  const used = [...state.usedQuestionIds].map(id=>state.questionBank.find(q=>q.id===id)).filter(Boolean);
  if(!used.length){ $('drawHistory').textContent = 'Aún no hay balotas.'; return; }
  $('drawHistory').innerHTML = used.map((q,i)=>`<div class="history-ball" title="${escapeHtml(q.topic)} · ${escapeHtml(q.type)}">${LETTERS[i%5]}${i+1}</div>`).join('');
}

function renderSecurity(){
  if(!state.securityEvents.length){
    $('securityLog').innerHTML = 'Sin intentos críticos. <b>0/3</b>';
    return;
  }
  $('securityLog').innerHTML = `<div class="security-count"><b>Intentos críticos:</b> ${state.securityEvents.length}/3</div>` +
    state.securityEvents.slice(-8).map((e,i)=>`<div><b>${i+1}.</b> ${escapeHtml(e.time)} · ${escapeHtml(e.type)}</div>`).join('');
}

function launchConfetti(){
  for(let i=0;i<36;i++){
    const s = document.createElement('span');
    s.className = 'confetti';
    s.style.left = `${Math.random()*100}vw`;
    s.style.background = [AVATAR_COLORS[0],AVATAR_COLORS[1],AVATAR_COLORS[2],AVATAR_COLORS[3],AVATAR_COLORS[4]][i%5];
    s.style.animationDelay = `${Math.random()*0.25}s`;
    s.style.transform = `rotate(${Math.random()*180}deg)`;
    document.body.appendChild(s);
    setTimeout(()=>s.remove(),2200);
  }
}

function recordSecurityEvent(type){
  if(!state.securityArmed || !state.started || state.voided) return;
  if(state.securityLocked) return; // un intento físico queda congelado hasta que el docente desbloquee.
  const t = Date.now();
  const recent = state.securityEvents[state.securityEvents.length-1];
  if(recent && t - recent.ms < 1500) return;
  state.securityEvents.push({time:nowStamp(), type, ms:t});
  renderSecurity();
  if(state.securityEvents.length >= 3){
    voidQuiz('Tres intentos críticos detectados: pantallazo/impresión, cambio de pantalla, Escape, minimización o salida de pantalla completa.');
    return;
  }
  lockForTeacher(type);
}

function voidQuiz(reason){
  if(state.voided) return;
  state.voided = true;
  state.voidReason = reason;
  state.gameEndedAt = new Date();
  stopTimer();
  stopGlobalTimer();
  state.players.forEach(p=>{ p.score = 0; });
  hideSecurityOverlay();
  renderAll();
  buildReport(true);
  $('reportModal').classList.remove('hidden');
}

function finishGame(){
  state.gameEndedAt = new Date();
  stopTimer();
  stopGlobalTimer();
  buildReport(false);
  $('reportModal').classList.remove('hidden');
}

function gradedResponses(player){
  return player.responses.filter(r => !['FIGURA','META'].includes(r.ball));
}

function gradeForPlayer(player){
  if(state.voided) return {hits:0,total:Math.max(1, player.totalQuestions || 0), ratio:0, grade5:'0.00'};
  const total = Math.max(player.totalQuestions || gradedResponses(player).length || 0, 0);
  const hits = player.hits || 0;
  const grade = total > 0 ? Math.min((hits / total) * 5.0, 5.0) : 0;
  return {hits,total,ratio: total ? hits/total : 0, grade5:grade.toFixed(2)};
}

function gradeFromScore(score){
  const capped = Math.max(0,Math.min(50,score));
  return { score50:capped, grade5:(capped/10).toFixed(2) };
}


function reportCoreResponses(player){
  return gradedResponses(player).filter(r => r && r.topic && r.topic !== 'Bingo');
}

function percentText(value){
  const n = Number.isFinite(value) ? value : 0;
  return `${Math.round(n*100)}%`;
}

function safePct(num, den){
  return den > 0 ? Math.max(0, Math.min(1, num / den)) : 0;
}

function reportTopicStats(player){
  const base = {};
  state.selectedTopics.forEach(k=>{
    base[TOPICS[k].title] = {topic:TOPICS[k].title, correct:0, total:0, types:new Set(), week:TOPICS[k].week};
  });
  reportCoreResponses(player).forEach(r=>{
    if(!base[r.topic]) base[r.topic] = {topic:r.topic, correct:0, total:0, types:new Set(), week:''};
    base[r.topic].total += 1;
    if(String(r.result).toLowerCase().includes('correcta')) base[r.topic].correct += 1;
    if(r.type) base[r.topic].types.add(r.type);
  });
  return Object.values(base).map(x=>({
    ...x,
    pct: safePct(x.correct, x.total),
    typeList: [...x.types].join(', ') || 'Sin preguntas registradas'
  }));
}

function reportWeakTopics(player){
  return reportTopicStats(player)
    .filter(t=>t.total > 0 && t.pct < .80)
    .sort((a,b)=>a.pct-b.pct || b.total-a.total);
}

function buildImprovementPlan(player){
  if(state.voided){
    return ['Repetir la actividad respetando pantalla completa y las reglas de seguridad antes de evaluar el desempeño matemático.'];
  }
  const weak = reportWeakTopics(player);
  if(!reportCoreResponses(player).length){
    return ['Realizar una nueva partida con al menos varias balotas respondidas para obtener diagnóstico por tema.'];
  }
  if(!weak.length){
    return ['Buen desempeño general. Mantener práctica con ejercicios integradores, justificación de procedimientos y control de tiempo.'];
  }
  const plans = [];
  weak.slice(0,3).forEach(t=>{
    if(/Potencias/i.test(t.topic)){
      plans.push('Series de Potencias: practicar radio e intervalo de convergencia, prueba del cociente/raíz y revisión de extremos.');
    }else if(/Taylor/i.test(t.topic)){
      plans.push('Series de Taylor: reforzar construcción de polinomios alrededor de un centro, cálculo de derivadas y uso de factoriales.');
    }else if(/Aproximación/i.test(t.topic)){
      plans.push('Aproximación con series: practicar sustitución numérica, estimación de errores y elección del grado adecuado del polinomio.');
    }else{
      plans.push(`${t.topic}: repasar definiciones, ejemplos resueltos y ejercicios de aplicación.`);
    }
  });
  return plans;
}

function reportFinalMessage(){
  if(state.voided){
    return `La partida fue anulada. Razón: ${escapeHtml(state.voidReason || 'evento de seguridad')}.`;
  }
  const leader = state.players.slice().sort((a,b)=>Number(gradeForPlayer(b).grade5)-Number(gradeForPlayer(a).grade5))[0];
  if(!leader) return 'La partida finaliza.';
  return `${escapeHtml(leader.name)} obtuvo la nota más alta de la partida. La partida finaliza.`;
}

function reportPlayerCard(player){
  const g = gradeForPlayer(player);
  const total = g.total || 0;
  const pct = safePct(player.hits || 0, total);
  const sec = state.securityEvents.length;
  const figures = [...player.patterns].length;
  return `<article class="report-player-card">
    <h3>${escapeHtml(player.name)}</h3>
    <p><b>Nota final:</b> ${g.grade5}/5.0</p>
    <p><b>Aciertos:</b> ${player.hits || 0} · <b>Errores:</b> ${player.misses || 0} · <b>Preguntas:</b> ${total}</p>
    <p><b>Figuras logradas:</b> ${figures} · <b>Eventos de seguridad:</b> ${sec}</p>
    <div class="report-mini-bar"><i style="width:${Math.round(pct*100)}%"></i></div>
  </article>`;
}

function reportGradeBars(){
  return state.players.map(p=>{
    const g = gradeForPlayer(p);
    const pct = safePct(Number(g.grade5), 5);
    return `<div class="report-bar-row">
      <div class="report-bar-name">${escapeHtml(p.name)}</div>
      <div class="report-bar-track"><i style="width:${Math.round(pct*100)}%"></i></div>
      <strong>${g.grade5}/5.0</strong>
    </div>`;
  }).join('');
}

function reportCorrectIncorrectBars(){
  return state.players.map(p=>{
    const total = Math.max(1, (p.hits || 0) + (p.misses || 0));
    const hitPct = Math.round(safePct(p.hits || 0,total)*100);
    const missPct = Math.round(safePct(p.misses || 0,total)*100);
    return `<div class="report-ci-row">
      <div class="report-bar-name">${escapeHtml(p.name)}</div>
      <div class="report-ci-track">
        <i class="ok" style="width:${hitPct}%"></i><i class="bad" style="width:${missPct}%"></i>
      </div>
      <strong>${p.hits || 0}/${p.misses || 0}</strong>
    </div>`;
  }).join('');
}

function reportSummaryRows(){
  return state.players.map(p=>{
    const g = gradeForPlayer(p);
    const total = g.total || 0;
    const pct = percentText(safePct(p.hits || 0,total));
    const figures = [...p.patterns].length;
    return `<tr>
      <td>${escapeHtml(p.name)}</td>
      <td>${g.grade5}/5.0</td>
      <td>${p.hits || 0}</td>
      <td>${p.misses || 0}</td>
      <td>${total}</td>
      <td>${pct}</td>
      <td>${figures}</td>
      <td>${state.securityEvents.length}</td>
    </tr>`;
  }).join('');
}

function reportRuleList(){
  return `<ul class="report-rules">
    <li>Respuesta correcta en una casilla candidata: suma 1 acierto y la balota queda brillante en el cartón.</li>
    <li>Respuesta incorrecta, tiempo agotado o uso incorrecto del botón “No está en mi cartón”: se registra 1 error. Responder en menos de 15 segundos no anula el quiz; solo queda registrado el tiempo de respuesta.</li>
    <li>El juego tiene un tiempo máximo total de 1 hora.</li>
    <li>La meta visual es completar una figura de 8 balotas y una figura de 7 balotas, para un total de 15 balotas del cartón activo.</li>
    <li>El quiz se bloquea con cada intento crítico: pantallazo/impresión, cambio de ventana, Escape, minimización o salida de pantalla completa. Para continuar, el docente debe escribir su contraseña privada. Al tercer intento crítico, el quiz queda anulado automáticamente.</li>
  </ul>`;
}

function reportSecurityBlock(){
  if(!state.securityEvents.length) return '<p>No se registraron eventos de seguridad.</p>';
  return `<ul>${state.securityEvents.map(e=>`<li><b>${e.time}</b> · ${escapeHtml(e.type)}</li>`).join('')}</ul>`;
}

function reportPauseBlock(){
  if(!state.pauseEvents.length) return '<p>No se registraron pausas de tiempo.</p>';
  return `<ul>${state.pauseEvents.map(e=>`<li><b>${e.time}</b> · ${escapeHtml(e.player)} · ${escapeHtml(e.ball)} · ${escapeHtml(e.action)}</li>`).join('')}</ul>`;
}

function reportTopicRows(player){
  return reportTopicStats(player).map(t=>{
    const pct = Math.round(t.pct*100);
    const label = t.total ? `${pct}%` : '—';
    return `<tr>
      <td>${escapeHtml(t.topic)}</td>
      <td>${t.correct}</td>
      <td>${t.total}</td>
      <td>${label}</td>
      <td><div class="topic-bar"><i style="width:${pct}%"></i></div></td>
    </tr>`;
  }).join('');
}

function reportPlayerDiagnostic(player){
  const g = gradeForPlayer(player);
  const pct = safePct(player.hits || 0, g.total || 0);
  const plan = buildImprovementPlan(player).map(x=>`<li>${escapeHtml(x)}</li>`).join('');
  return `<section class="report-diagnostic">
    <h3>${escapeHtml(player.name)}</h3>
    <p><b>Nota:</b> ${g.grade5}/5.0 · <b>Aciertos:</b> ${player.hits || 0} · <b>Errores:</b> ${player.misses || 0} · <b>Porcentaje de acierto:</b> ${percentText(pct)}</p>
    <div class="wide-success-bar"><i style="width:${Math.round(pct*100)}%"></i></div>
    <p><b>Minimizaciones / salidas / pantallazos:</b> ${state.securityEvents.length}</p>
    <table class="topic-table">
      <thead><tr><th>Tema</th><th>Correctas</th><th>Total</th><th>%</th><th>Gráfica</th></tr></thead>
      <tbody>${reportTopicRows(player)}</tbody>
    </table>
    <h4>Plan de mejora de ${escapeHtml(player.name)}</h4>
    <ul>${plan}</ul>
  </section>`;
}

function reportDetailRows(player){
  const rows = reportCoreResponses(player).slice(-40).map(r=>`<tr>
    <td>${r.time}</td>
    <td>${escapeHtml(r.ball)}</td>
    <td>${escapeHtml(r.topic)}</td>
    <td>${escapeHtml(r.type)}</td>
    <td>${escapeHtml(r.result)}</td>
    <td>${escapeHtml(String(r.chosen))}</td>
    <td>${r.elapsed}s</td>
  </tr>`).join('');
  return rows || '<tr><td colspan="7">Sin respuestas registradas.</td></tr>';
}

function reportPlayerDetails(){
  return state.players.map(p=>`<details class="report-details"><summary>Ver detalle de respuestas de ${escapeHtml(p.name)}</summary>
    <table><thead><tr><th>Hora</th><th>Balota</th><th>Tema</th><th>Tipo</th><th>Resultado</th><th>Elegida</th><th>Tiempo</th></tr></thead>
    <tbody>${reportDetailRows(p)}</tbody></table>
  </details>`).join('');
}

function buildReport(isVoid){
  const start = state.gameStartedAt ? state.gameStartedAt.toLocaleString('es-CO') : '--';
  const end = state.gameEndedAt ? state.gameEndedAt.toLocaleString('es-CO') : new Date().toLocaleString('es-CO');
  const topics = state.selectedTopics.map(k=>`Semana ${TOPICS[k].week}: ${TOPICS[k].title}`).join(' · ');
  const duration = state.gameStartedAt ? Math.max(0, Math.round(((state.gameEndedAt || new Date()) - state.gameStartedAt)/1000)) : 0;
  const first = state.players[0] ? gradeForPlayer(state.players[0]) : {grade5:'0.00'};
  $('reportContent').innerHTML = `
    <section class="report-cover ${state.voided ? 'voided' : ''}">
      <div class="report-glow"></div>
      <h1>Informe final de la partida</h1>
      <p class="report-lead">${reportFinalMessage()}</p>
      <p>La nota se calcula sobre <b>5.0</b>. Duración aproximada: <b>${formatClockSeconds(duration)}</b>. Eventos de seguridad registrados: <b>${state.securityEvents.length}</b>.</p>
      ${state.voided ? `<div class="void-banner">QUIZ ANULADO · Nota en cero · ${escapeHtml(state.voidReason)}</div>` : ''}
      <div class="report-player-grid">${state.players.map(reportPlayerCard).join('')}</div>
    </section>

    <section class="report-panel">
      <h2>Notas por jugador sobre 5.0</h2>
      <div class="report-bars">${reportGradeBars()}</div>
    </section>

    <section class="report-panel">
      <h2>Preguntas correctas e incorrectas</h2>
      <div class="legend"><span class="dot ok"></span> Correctas <span class="dot bad"></span> Incorrectas</div>
      <div class="report-ci-bars">${reportCorrectIncorrectBars()}</div>
    </section>

    <section class="report-panel">
      <h2>Resumen por jugador</h2>
      <table class="summary-table">
        <thead><tr><th>Jugador</th><th>Nota / 5.0</th><th>Correctas</th><th>Incorrectas</th><th>Total</th><th>% acierto</th><th>Figuras</th><th>Salidas</th></tr></thead>
        <tbody>${reportSummaryRows()}</tbody>
      </table>
    </section>

    <section class="report-panel">
      <h2>Reglas aplicadas</h2>
      <p><b>Cálculo de la nota:</b> \(\min((\text{número de aciertos}/\text{número total de preguntas})\cdot 5.0,\,5.0)\). En el reporte también se muestra el logro visual de figuras, pero la nota final se calcula con la proporción de aciertos.</p>
      ${reportRuleList()}
      <p><b>Temas evaluados:</b> ${topics}</p>
      <p><b>Figuras del bingo:</b> el juego exige completar 2 figuras objetivo: una de 8 casillas y una de 7 casillas. Entre ambas representan 15 balotas del cartón activo.</p>
    </section>

    <section class="report-panel">
      <h2>Registro de salidas, minimizaciones o intentos de pantallazo</h2>
      ${reportSecurityBlock()}
      <h2>Pausas del botón “Detener tiempo para pensar”</h2>
      ${reportPauseBlock()}
    </section>

    <section class="report-panel">
      <h2>Porcentajes, temas por reforzar y plan de mejora</h2>
      ${state.players.map(reportPlayerDiagnostic).join('')}
    </section>

    <section class="report-panel">
      <h2>Detalle de respuestas</h2>
      ${reportPlayerDetails()}
      <p class="report-note"><b>Nota técnica:</b> el modo seguro registra eventos observables desde el navegador. Ningún navegador puede garantizar detección perfecta de aplicaciones externas de captura o supervisión del sistema operativo.</p>
    </section>
  `;
  typeset();
}

async function downloadPdf(){
  const content = $('reportContent');
  const filename = `informe-bingo-series-${new Date().toISOString().slice(0,10)}.pdf`;
  if(window.jspdf?.jsPDF && window.html2canvas){
    // Renderiza el informe completo y luego lo corta por páginas.
    // Esto evita que el mismo bloque de texto aparezca superpuesto en el PDF.
    const canvas = await html2canvas(content,{
      scale:2,
      backgroundColor:'#13071f',
      useCORS:true,
      windowWidth:Math.max(content.scrollWidth, content.offsetWidth),
      windowHeight:Math.max(content.scrollHeight, content.offsetHeight)
    });
    const pdf = new window.jspdf.jsPDF('p','mm','a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const imgWidth = pageWidth - margin*2;
    const usableHeight = pageHeight - margin*2;
    const pxPerMm = canvas.width / imgWidth;
    const pageSliceHeightPx = Math.floor(usableHeight * pxPerMm);

    let page = 0;
    for(let y = 0; y < canvas.height; y += pageSliceHeightPx){
      const sliceHeight = Math.min(pageSliceHeightPx, canvas.height - y);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeight;
      const ctx = pageCanvas.getContext('2d');
      ctx.fillStyle = '#13071f';
      ctx.fillRect(0,0,pageCanvas.width,pageCanvas.height);
      ctx.drawImage(canvas,0,y,canvas.width,sliceHeight,0,0,canvas.width,sliceHeight);
      const imgData = pageCanvas.toDataURL('image/png');
      const sliceHeightMm = sliceHeight / pxPerMm;
      if(page > 0) pdf.addPage();
      pdf.addImage(imgData,'PNG',margin,margin,imgWidth,sliceHeightMm);
      page += 1;
    }
    pdf.save(filename);
  }else{
    window.print();
  }
}

function downloadJson(){
  const data = {
    activity:'Bingo Matemático - Series y Taylor',
    startedAt:state.gameStartedAt,
    endedAt:state.gameEndedAt || new Date(),
    topics:state.selectedTopics.map(k=>TOPICS[k]),
    voided:state.voided,
    voidReason:state.voidReason,
    securityEvents:state.securityEvents,
    pauseEvents:state.pauseEvents,
    players:state.players.map(p=>({name:p.name, hits:p.hits, misses:p.misses, totalQuestions:p.totalQuestions || gradedResponses(p).length, grade:gradeForPlayer(p), patterns:[...p.patterns], responses:p.responses}))
  };
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `datos-bingo-series-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function openTeacherModal(){ $('teacherModal').classList.remove('hidden'); }
function closeTeacherModal(){ $('teacherModal').classList.add('hidden'); }
function skipBall(){
  if(requireFullscreenForAction()) return;
  if(!state.currentQuestion) return;
  stopTimer();
  activePlayer().responses.push(responseRecord('Balota saltada por docente','Saltada',0));
  showFeedback(false, `Balota saltada por docente.<br><br><b>Respuesta:</b> ${state.currentQuestion.answer}`);
  endQuestionTurn(false);
  closeTeacherModal();
}

function bindEvents(){
  if($('launchFullBtn')) $('launchFullBtn').addEventListener('click', enterFromLaunchGate);
  $('unlockBtn').addEventListener('click',()=>{
    if(validTeacherPassword($('teacherPassword').value)){
      state.unlocked = true;
      $('lockError').textContent = '';
      requestFullscreenSoft();
      showScreen('setupScreen');
      setupPlayerInputs();
      typeset();
      scheduleLayoutFit();
    }else{
      $('lockError').textContent = 'Clave incorrecta. Intente nuevamente.';
    }
  });
  $('teacherPassword').addEventListener('keydown',e=>{ if(e.key==='Enter') $('unlockBtn').click(); });
  $('backLockBtn').addEventListener('click',()=>{ requestFullscreenSoft(); showScreen('lockScreen'); });
  $('playerCount').addEventListener('change',setupPlayerInputs);
  $('startGameBtn').addEventListener('click',()=>{ requestFullscreenSoft(); startGame(); });
  $('drawBallBtn').addEventListener('click',drawBall);
  $('noCardBtn').addEventListener('click',handleNoCard);
  $('hintBtn').addEventListener('click',showHint);
  $('pauseTimeBtn').addEventListener('click',togglePauseTime);
  $('continueBtn').addEventListener('click',continueTurn);
  $('closeCellModal').addEventListener('click',closeCellModal);
  $('closeCellModalBottom').addEventListener('click',closeCellModal);
  $('markCellBtn').addEventListener('click',markActiveCell);
  $('finishBtn').addEventListener('click',finishGame);
  $('teacherPanelBtn').addEventListener('click',openTeacherModal);
  $('closeTeacherModal').addEventListener('click',closeTeacherModal);
  $('forceReportBtn').addEventListener('click',()=>{ closeTeacherModal(); finishGame(); });
  $('resetBallBtn').addEventListener('click',skipBall);
  $('voidQuizBtn').addEventListener('click',()=>{ closeTeacherModal(); voidQuiz('Anulación manual realizada desde la ventana docente.'); });
  $('resumeFullscreenBtn').addEventListener('click',()=>requestFullscreenSoft().then(scheduleLayoutFit));
  $('fullscreenReturnBtn').addEventListener('click',unlockSecurityByTeacher);
  $('securityUnlockBtn').addEventListener('click',unlockSecurityByTeacher);
  $('securityTeacherPassword').addEventListener('keydown',e=>{ if(e.key==='Enter') unlockSecurityByTeacher(); });
  $('securityTeacherPassword').addEventListener('input',()=>{ const err=$('securityUnlockError'); if(err) err.textContent=''; });
  $('closeReportBtn').addEventListener('click',()=>$('reportModal').classList.add('hidden'));
  $('downloadPdfBtn').addEventListener('click',downloadPdf);
  $('downloadJsonBtn').addEventListener('click',downloadJson);

  window.addEventListener('resize',()=>{ updateViewportVars(); scheduleLayoutFit(); enforceFullscreen('Cambio de tamaño fuera de pantalla completa', false); });
  window.addEventListener('orientationchange',()=>setTimeout(()=>{ updateViewportVars(); scheduleLayoutFit(); enforceFullscreen('Cambio de orientación fuera de pantalla completa', false); },250));
  ['pointerdown','touchstart','click','keydown'].forEach(evt=>{
    document.addEventListener(evt,()=>{
      if(state.started && state.securityArmed && !state.voided && !state.securityLocked && !isFullscreenActive()) requestFullscreenSoft();
    }, {capture:true, passive:true});
  });
  setInterval(()=>{
    if(state.started && state.securityArmed && !state.voided) enforceFullscreen('La partida no está en pantalla completa', false);
  }, 1200);

  document.addEventListener('contextmenu',e=>{ if(state.securityArmed){ e.preventDefault(); } });
  document.addEventListener('keydown',e=>{
    const k = e.key.toLowerCase();
    const critical = e.key === 'PrintScreen' || e.key === 'Escape' || (e.ctrlKey && ['p'].includes(k));
    const preventive = e.key === 'F12' || (e.ctrlKey && ['u','s'].includes(k)) || (e.ctrlKey && e.shiftKey && ['i','j','c'].includes(k));
    if((critical || preventive) && state.securityArmed){
      e.preventDefault();
      if(critical){
        const label = e.key === 'Escape' ? 'Intento de salir con tecla Escape' : (e.key === 'PrintScreen' ? 'Intento de pantallazo' : 'Intento de impresión o captura');
        recordSecurityEvent(label);
      }
      if(e.key === 'PrintScreen' && navigator.clipboard?.writeText){ navigator.clipboard.writeText('Captura bloqueada por modo seguro del quiz.').catch(()=>{}); }
    }
  });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) recordSecurityEvent('Cambio de pestaña o minimización'); });
  window.addEventListener('blur',()=>recordSecurityEvent('La ventana perdió el foco'));
  window.addEventListener('beforeprint',e=>{ recordSecurityEvent('Intento de impresión o captura de reporte'); });
  ['fullscreenchange','webkitfullscreenchange','MSFullscreenChange'].forEach(evt=>{
    document.addEventListener(evt,()=>{
      updateViewportVars();
      scheduleLayoutFit();
      if(state.securityArmed && state.started && !isFullscreenActive() && !state.voided){
        enforceFullscreen('Salida de pantalla completa', false);
        recordSecurityEvent('Salida de pantalla completa');
      }else if(isFullscreenActive() && $('fullscreenBlock')){
        state.fullscreenLockActive = false;
        hideSecurityOverlay();
      }
    });
  });
}

function tickClock(){
  const el = $('clockText');
  if(!el) return;
  const d = new Date();
  const hh = String(d.getHours()).padStart(2,'0');
  const mm = String(d.getMinutes()).padStart(2,'0');
  const ss = String(d.getSeconds()).padStart(2,'0');
  el.textContent = `${hh}:${mm}:${ss}`;
}

function init(){
  updateViewportVars();
  setupTopics();
  setupPlayerInputs();
  bindEvents();
  tickClock();
  setInterval(tickClock,1000);
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('service-worker.js').catch(()=>{}); }
  typeset();
  activateInitialFullscreenGate();
  scheduleLayoutFit();
  setTimeout(scheduleLayoutFit,350);
}

document.addEventListener('DOMContentLoaded', init);
