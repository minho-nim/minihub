// 포트폴리오 탭 전환. CSP(script-src 'self')가 안쪽 스크립트를 막아서 따로 둔다.
(function(){
  var tabs=[].slice.call(document.querySelectorAll('[role="tab"]'));
  function pick(t,focus){
    tabs.forEach(function(b){var on=b===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;document.getElementById(b.getAttribute('aria-controls')).hidden=!on;});
    if(focus)t.focus();
  }
  tabs.forEach(function(b,i){
    b.addEventListener('click',function(){pick(b)});
    b.addEventListener('keydown',function(e){
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();pick(tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length],true);}
    });
  });
})();
