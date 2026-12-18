const screen = document.querySelector('.screen');
const radio = document.querySelector('.radio');
if(new URLSearchParams(location.search).has('portfolio')) {
  const style = document.createElement('style');
  style.textContent = 'html,body,.presentation{background:transparent!important}.presentation{padding:0!important;height:100svh;min-height:0!important;overflow:hidden}footer{display:none!important}.device-wrap{width:411px!important;flex-shrink:0;transform-origin:center center}.phone{padding:12px!important;border-radius:65px!important}';
  document.head.append(style);
  style.textContent += '.phone{box-shadow:0 0 0 1px #5c5d57,0 0 0 3px #b5b5ad,1px 2px 0 4px #64665f!important}';
  const device = document.querySelector('.device-wrap');
  const fitDevice = () => {
    const scale = Math.min((innerWidth - 32) / 411, (innerHeight - 32) / device.offsetHeight);
    device.style.transform = `scale(${Math.max(.1, scale)})`;
  };
  new ResizeObserver(fitDevice).observe(document.querySelector('.presentation'));
  fitDevice();
  let step = 0;
  setInterval(() => {
    if(document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelector(step++ % 8 < 4 ? '.next' : '.previous')?.click();
  }, 4200);
}
function fit(){radio.style.transform = `scale(${screen.clientWidth/385})`;}
new ResizeObserver(fit).observe(screen); fit();
if(new URLSearchParams(location.search).has('screen')){document.body.classList.add('screen-only');fit();}
document.querySelector('#mode').addEventListener('click',()=>{location.search='screen';});
const play=document.querySelector('.play');
play.addEventListener('click',()=>{const playing=play.getAttribute('aria-pressed')!=='true';play.setAttribute('aria-pressed',String(playing));document.querySelector('.player').classList.toggle('is-paused',!playing);play.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');document.querySelector('.status').textContent=playing?'Демо воспроизведения · без аудиопотока':'На паузе · демо без аудиопотока';});
