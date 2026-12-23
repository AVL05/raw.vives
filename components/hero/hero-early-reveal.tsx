// The hero normally reveals its wordmark once React has hydrated and the
// photograph has decoded. Hydration is the slow part on constrained devices, so
// this inline script performs the same check as `useHeroStage` as soon as the
// server-rendered photograph has decoded, and writes the same two attributes
// (`data-stage`, `data-occlusion`) that the CSS keys on. The hook still runs
// after hydration and reaches the same state; if the script never ran (client
// navigation, scripts blocked) the hook alone drives the reveal.
//
// Keep it equivalent to `use-hero-stage.ts`: both images must decode (the
// second within a grace period) and the SVG filter must be live.
export const HERO_EARLY_REVEAL_SCRIPT = `(function(){var h=document.getElementById("hero");if(!h)return;var b=h.querySelector(".rv-sig__layer--base img"),o=h.querySelector(".rv-sig__layer--front img");if(!b)return;
function L(i){return new Promise(function(r){if(i.complete)return r(i.naturalWidth>0);i.addEventListener("load",function(){r(i.naturalWidth>0)});i.addEventListener("error",function(){r(false)})})}
var g=new Promise(function(r){setTimeout(function(){r(false)},1500)});
L(b).then(function(ok){if(h.dataset.stage!=="loading")return;if(!ok){h.dataset.stage="failed";h.dataset.occlusion="off";return}
Promise.race([o?L(o):Promise.resolve(false),g]).then(function(ook){if(h.dataset.stage!=="loading")return;var on=!!(ook&&o&&(!window.CSS||!CSS.supports||CSS.supports("filter","url(#rv-sig-silhouette)"))&&getComputedStyle(o).filter!=="none");h.dataset.occlusion=on?"on":"off";h.dataset.stage="ready"})})})();`;

export function HeroEarlyReveal() {
  return <script dangerouslySetInnerHTML={{ __html: HERO_EARLY_REVEAL_SCRIPT }} />;
}
