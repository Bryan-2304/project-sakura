
/* Project Sakura v3.1
   Component 03.2 — Navigation & Progress Patch
*/

document.addEventListener("DOMContentLoaded", () => {
  const sections = [...document.querySelectorAll("main section[id]")];
  const navButtons = [...document.querySelectorAll(".bottom-nav button")];

  const navMap = [
    "hero",
    "journey-overview",
    "mission-complete",
    "dinner",
    "resources"
  ];

  function scrollToSection(id){
    const el=document.getElementById(id);
    if(!el) return;
    const header=document.querySelector(".app-header");
    const offset=(header?.offsetHeight||0)+8;
    window.scrollTo({
      top:el.getBoundingClientRect().top+window.scrollY-offset,
      behavior:"smooth"
    });
  }

  navButtons.forEach((btn,i)=>{
    btn.onclick=()=>scrollToSection(navMap[i]);
  });

  const observer=new IntersectionObserver((entries)=>{
    const visible=entries
      .filter(e=>e.isIntersecting)
      .sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
    if(!visible) return;

    const id=visible.target.id;

    let active=0;
    if(id==="resources") active=4;
    else if(id==="mission-complete") active=2;
    else if(["dinner","night-walk","hotel"].includes(id)) active=3;
    else if(id==="journey-overview") active=1;

    navButtons.forEach((b,n)=>b.classList.toggle("active",n===active));

    const progress=document.querySelector(".progress-fill");
    const pct=document.querySelector("[data-progress-percent]");
    const idx=Math.max(0,sections.findIndex(s=>s.id===id));
    const percent=Math.round(((idx+1)/sections.length)*100);
    document.querySelectorAll(".progress-fill").forEach(p=>p.style.width=percent+"%");
    document.querySelectorAll("[data-progress-percent]").forEach(p=>p.textContent=percent+"%");
  },{
    threshold:0.35,
    rootMargin:"-20% 0px -45% 0px"
  });

  sections.forEach(s=>observer.observe(s));

  document.querySelectorAll("[data-next-step]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const sec=btn.closest("section");
      const idx=sections.indexOf(sec);
      if(idx>=0 && idx<sections.length-1){
        scrollToSection(sections[idx+1].id);
      }
    });
  });

  document.querySelectorAll("[data-previous-step]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const sec=btn.closest("section");
      const idx=sections.indexOf(sec);
      if(idx>0){
        scrollToSection(sections[idx-1].id);
      }
    });
  });

  console.info("Project Sakura Component 03.2 loaded.");
});
