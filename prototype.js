const statusLine = document.querySelector('[role=status]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stars = [...document.querySelectorAll('.star')];
const closingTitle = document.querySelector('.closing-title');
let titlePointer = null;
function followWithTitle(e) {
  // Ignore hand tremor until the pointer has made a deliberate movement.
  if (titlePointer && Math.hypot(e.clientX-titlePointer.x, e.clientY-titlePointer.y) < 14) return;
  titlePointer = {x:e.clientX, y:e.clientY};
  closingTitle.style.transform = `translate3d(${x*9}px, ${y*6}px, 0)`;
}
function centerTitle() {
  titlePointer = null;
  closingTitle.style.removeProperty('transform');
}
let frame = 0;
let x = 0, y = 0;
function moveStars() {
  frame = 0;
  stars.forEach((star, i) => {
    const direction = i % 2 ? -1 : 1;
    star.style.transform = 'translate(' + (direction*x*13) + 'px,' + (y*9) + 'px) rotate(' + (direction*x*2.4) + 'deg)';
  });
}
function scheduleMotion() {
  if (!frame) frame = requestAnimationFrame(moveStars);
}
document.addEventListener('pointermove', e => {
  if (reduced.matches || e.pointerType === 'touch') return;
  x = 2*e.clientX/innerWidth - 1;
  y = 2*e.clientY/innerHeight - 1;
  followWithTitle(e);
  scheduleMotion();
});
document.documentElement.addEventListener('pointerleave', () => { x = y = 0; centerTitle(); scheduleMotion(); });

reduced.addEventListener('change', () => {
  if (!reduced.matches) return;
  x = y = 0;
  centerTitle();
  moveStars();
});

document.querySelectorAll('.photo-control').forEach(button => {
  let hover = false, pinned = false;
  function update() {
    button.classList.toggle('active', hover || pinned);
    button.setAttribute('aria-pressed', String(hover || pinned));
  }
  button.addEventListener('pointerenter', e => { hover = e.pointerType !== 'touch'; update(); });
  button.addEventListener('pointerleave', () => { hover = false; update(); });
  button.addEventListener('click', e => {
    if (hover && e.detail) return;
    pinned = !pinned; update();
  });
});
document.querySelectorAll('[data-register]').forEach(button => {
  const notice = document.getElementById('notice-' + button.dataset.register);
  let timer;
  const dismiss = () => { clearTimeout(timer); notice.classList.remove('visible'); };
  button.addEventListener('pointerleave', dismiss);
  button.addEventListener('blur', dismiss);
  button.addEventListener('click', () => {
    clearTimeout(timer);
    notice.classList.add('visible');
    statusLine.textContent = notice.textContent;
    timer = setTimeout(dismiss, 850);
  });
});

// Both faces reuse the paper outline, perforations and ruling from the Figma layer.
function svgNode(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([key,value]) => node.setAttribute(key,value));
  return node;
}
function makeFace(card, reverse) {
  const svg = svgNode('svg', {viewBox:'0 0 359 222',class:reverse?'reverse':'obverse','aria-hidden':'true'});
  const paper = svgNode('g', reverse ? {transform:'translate(359 0) scale(-1 1)'} : {});
  paper.append(svgNode('use', {href:'#'+card.dataset.face,transform:card.dataset.local}));
  svg.append(paper);
  if (reverse) {
    const left = card.dataset.type === '106' ? 30 : 9;
    svg.append(svgNode('rect',{x:left,y:10,width:321,height:204,fill:'#FBFBF4'}));
    const text = svgNode('text', {fill:'#65394C','font-family':'Inter Tight','font-weight':'500','font-size':23,'text-anchor':'middle'});
    const words = card.dataset.lines.toUpperCase().split('|');
    words.forEach((line,i) => {
      const row = svgNode('tspan',{x:left+160.5,y:120+(i-(words.length-1)/2)*28});
      row.textContent=line;
      text.append(row);
    });
    svg.append(text);
  }
  return svg;
}

const viewer = document.createElement('button');
viewer.type = 'button';
viewer.className = 'card-viewer';
viewer.hidden = true;
document.body.append(viewer);
let selected = null;
function closeCard(restoreFocus = false) {
  if (!selected) return;
  const previous = selected;
  previous.setAttribute('aria-pressed','false');
  selected = null;
  viewer.hidden = true;
  viewer.getAnimations().forEach(a => a.cancel());
  if (restoreFocus) previous.focus({preventScroll:true});
}
function openCard(card) {
  if (selected === card) { closeCard(true); return; }
  closeCard();
  selected = card;
  card.setAttribute('aria-pressed','true');
  viewer.replaceChildren(makeFace(card,false),makeFace(card,true));
  viewer.setAttribute('aria-label',card.dataset.task+'. Закрыть карточку');
  viewer.hidden = false;
  const from = card.getBoundingClientRect();
  const to = viewer.getBoundingClientRect();
  const dx = from.x+from.width/2-to.x-to.width/2;
  const dy = from.y+from.height/2-to.y-to.height/2;
  const scale = card.querySelector('rect:last-child').width.baseVal.value * document.querySelector('main > svg').clientWidth / 1440 / to.width;
  if (!reduced.matches) {
    viewer.animate([
      {transform:'translate('+dx+'px,'+dy+'px) rotate('+card.dataset.angle+'deg) scale('+scale+') rotateY(0deg)'},
      {transform:'translate(0,0) rotate(0deg) scale(1) rotateY(180deg)'}
    ],{duration:480,easing:'cubic-bezier(.22,.75,.22,1)'});
  }
  viewer.focus({preventScroll:true});
}
document.querySelectorAll('.card').forEach(card => card.addEventListener('click',() => openCard(card)));
viewer.addEventListener('click',() => closeCard(true));
document.addEventListener('pointerdown',e => {
  if (!e.target.closest('.card,.card-viewer')) closeCard();
});
document.addEventListener('keydown',e => { if (e.key === 'Escape') closeCard(true); });
document.addEventListener('scroll',() => closeCard(),{passive:true});
document.querySelectorAll('[role=button]').forEach(button => {
  button.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) button.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    }
  });
});
