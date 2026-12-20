// Keep the selected appearance when following a link between pages.
(()=>{
  const button=document.getElementById('themeBtn');
  let theme;
  try{theme=localStorage.getItem('theme');}catch{}
  if(theme!=='light'&&theme!=='dark')theme=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';
  function apply(){
    document.documentElement.dataset.theme=theme;
    const tint=document.querySelector('meta[name="theme-color"]');
    if(tint)tint.content=theme==='dark'?'#110f13':'#f7f5f8';
    button.title=theme==='dark'?'切換至淺色模式':'切換至深色模式';
    button.setAttribute('aria-label',button.title);
    button.hidden=false;
  }
  apply();
  button.addEventListener('click',()=>{
    theme=theme==='dark'?'light':'dark';
    apply();
    try{localStorage.setItem('theme',theme);}catch{}
    document.dispatchEvent(new Event('themechange'));
  });
})();
