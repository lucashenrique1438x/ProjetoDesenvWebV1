/* =========================================================
   montagem.js — efeito de scroll: as peças começam espalhadas
   pelos cantos e se encaixam conforme a página rola.
   ========================================================= */
(() => {
  /* Peças: posição final (centro, em % da caixa 1000x620), largura (% da caixa), camada,
     posição inicial (canto da tela, fração do viewport), rotação inicial e janela de animação [início, fim] do scroll */
  const P = [
    // FREIOS
    {id:'disco',        src:'img/disco.webp',        x:30, y:44, w:39, z:3, sx:.07, sy:.22, r:-38, t:[.09,.30]},
    {id:'pastilhas',    src:'img/pastilhas.webp',    x:57, y:83, w:37, z:7, sx:.94, sy:.93, r:24,  t:[.13,.34]},
    // SUSPENSÃO
    {id:'bieleta',      src:'img/bieleta.webp',      x:22, y:83, w:31, z:6, sx:.06, sy:.88, r:-28, t:[.36,.52]},
    // MOTOR
    {id:'filtro-cabine',src:'img/filtro-cabine.webp',x:68, y:27, w:27, z:1, sx:.92, sy:.20, r:22,  t:[.54,.68]},
    {id:'oleo',         src:'img/oleo.webp',         x:87, y:37, w:13, z:2, sx:.84, sy:.74, r:30,  t:[.57,.71]},
    {id:'filtro-ar',    src:'img/filtro-ar.webp',    x:67, y:55, w:33, z:3, sx:.68, sy:.16, r:-18, t:[.60,.74]},
    {id:'filtro-oleo',  src:'img/filtro-oleo.webp',  x:58, y:59, w:12, z:4, sx:.03, sy:.58, r:35,  t:[.63,.77]},
    {id:'filtro-comb',  src:'img/filtro-comb.webp',  x:46, y:64, w:9,  z:5, sx:.30, sy:.94, r:-30, t:[.66,.79]},
    {id:'valvula',      src:'img/valvula.webp',      x:82, y:72, w:19, z:6, sx:.26, sy:.18, r:20,  t:[.69,.82]},
  ];

  const box = document.getElementById('box');
  const sec = document.getElementById('montagem');
  const heads = [...document.querySelectorAll('.head')];
  const steps = [...document.querySelectorAll('#steps span')];
  const hint = document.getElementById('hint');
  const floor = document.getElementById('floor');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  P.forEach(p => {
    const el = document.createElement('div');
    el.className = 'piece';
    el.style.cssText = `width:${p.w}%;left:${p.x}%;top:${p.y}%;z-index:${p.z}`;
    el.innerHTML = `<img src="${p.src}" alt="">`;
    box.appendChild(el);
    p.el = el;
  });

  const clamp = (v,a=0,b=1) => Math.min(b, Math.max(a, v));
  const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
  const lerp = (a,b,t) => a + (b - a) * t;

  let vw, vh, rect;
  function measure(){
    vw = innerWidth; vh = innerHeight;
        rect = box.getBoundingClientRect();
  }

  function render(){
    let prog;
    if (reduce) prog = 1;
    else {
      const r = sec.getBoundingClientRect();
      prog = clamp(-r.top / (sec.offsetHeight - vh));
    }

    P.forEach(p => {
      const el = p.el;
      // centro final em px de tela
      const fw = rect.width * p.w / 100;
      const fh = el.offsetHeight || fw;
      const fx = rect.left + rect.width * p.x / 100;
      const fy = rect.top + rect.height * p.y / 100;
      // ponto de partida no canto da tela
      const sx = p.sx * vw, sy = p.sy * vh;
      const t = ease(clamp((prog - p.t[0]) / (p.t[1] - p.t[0])));
      const dx = lerp(sx - fx, 0, t);
      const dy = lerp(sy - fy, 0, t);
      const rot = lerp(p.r, 0, t);
      const sc = lerp(.62, 1, t);
      el.style.transform = `translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${rot}deg) scale(${sc})`;
      el.style.opacity = lerp(.55, 1, t);
      el.style.filter = `drop-shadow(0 18px 24px #000a) brightness(${lerp(.7,1,t)})`;
    });

    heads.forEach(h => {
      const a = +h.dataset.from, b = +h.dataset.to, f = .035;
      let o = reduce ? (h.classList.contains('final') ? 1 : 0)
            : clamp((prog - a) / f) * clamp((b - prog) / f);
      if (a === 0 && !reduce) o = clamp((b - prog) / f);
      h.style.opacity = o;
      const base = h.classList.contains('intro') ? 'translateY(-50%) ' : '';
      h.style.transform = base + `translateY(${(1 - o) * 18}px)`;
      h.style.pointerEvents = o > .5 ? 'auto' : 'none';
    });

    const stage = prog < .09 ? 0 : prog < .35 ? 1 : prog < .53 ? 2 : prog < .85 ? 3 : 4;
    steps.forEach(s => s.classList.toggle('on', +s.dataset.s <= stage && stage > 0));
    hint.style.opacity = clamp(1 - prog * 12);
    document.getElementById('steps').style.opacity = reduce ? 1 : clamp((prog - .07) * 30);
    floor.style.opacity = clamp((prog - .1) * 3);
  }

  let ticking = false;
  const onScroll = () => { if (!ticking){ ticking = true; requestAnimationFrame(() => { render(); ticking = false; }); } };
  addEventListener('scroll', onScroll, {passive:true});
  addEventListener('resize', () => { measure(); render(); });
  // imagens carregadas => alturas corretas
  Promise.all(P.map(p => p.el.querySelector('img').decode().catch(()=>{}))).then(() => { measure(); render(); });
  measure(); render();

  /* ---------- reveal das seções ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .15 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();
