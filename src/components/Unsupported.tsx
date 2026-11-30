// Shown instead of the app on browsers too old to run it (no JS framework needed).
// A tiny ES5 script in <head> tests one modern feature the CSS and JS bundle rely on
// (color-mix() = Chrome 111 / Safari 16.2 / Firefox 113 era, plus Array.at) and adds
// class "rehat-old" to <html>. Plain CSS below then hides the app and shows this card with a
// pure-CSS animation, so it works even where React never starts.
// FACT: a Samsung J2 Prime (Android 6) usually cannot update Chrome that far, so it lands here;
// a Nokia 3310 has no browser that can run any of this. ASSUMPTION: Firefox on old Android may
// still be new enough; untested.
const CHECK = `(function(){var ok=false;try{ok=!!(window.CSS&&CSS.supports&&CSS.supports('color','color-mix(in srgb, red, blue)')&&window.Promise&&window.fetch&&[].at);}catch(e){}if(!ok){document.documentElement.className+=' rehat-old';}})();`;

const CSS = `
#rehat-old{display:none}
.rehat-old body>*{display:none!important}
.rehat-old body>#rehat-old{display:block!important}
#rehat-old{font-family:sans-serif;text-align:center;padding:40px 20px;color:#14201d;background:#eef3f2;min-height:100vh;box-sizing:border-box}
#rehat-old .ph{position:relative;width:90px;height:150px;margin:20px auto 28px;border:6px solid #0f766e;border-radius:18px;background:#fff;-webkit-animation:rw 1.6s ease-in-out infinite;animation:rw 1.6s ease-in-out infinite}
#rehat-old .ph:before{content:'';position:absolute;left:30px;top:8px;width:18px;height:4px;border-radius:2px;background:#0f766e}
#rehat-old .ey{position:absolute;top:52px;width:10px;height:10px;border-radius:5px;background:#14201d}
#rehat-old .l{left:22px}#rehat-old .r{right:22px}
#rehat-old .mo{position:absolute;left:24px;top:84px;width:30px;height:14px;border:4px solid #14201d;border-bottom:0;border-radius:16px 16px 0 0}
#rehat-old .x{position:absolute;right:-22px;top:-22px;width:44px;height:44px;line-height:44px;border-radius:22px;background:#b42318;color:#fff;font-size:28px;font-weight:bold;-webkit-animation:rp 1.6s ease-in-out infinite;animation:rp 1.6s ease-in-out infinite}
#rehat-old h1{font-size:24px;margin:0 0 8px}
#rehat-old p{font-size:18px;margin:0 auto 6px;max-width:320px;color:#45524e}
#rehat-old .ar{font-size:40px;color:#0f766e;margin:12px 0}
@-webkit-keyframes rw{0%,100%{-webkit-transform:rotate(-6deg)}50%{-webkit-transform:rotate(6deg)}}
@keyframes rw{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@-webkit-keyframes rp{0%,100%{-webkit-transform:scale(1)}50%{-webkit-transform:scale(1.2)}}
@keyframes rp{0%,100%{transform:scale(1)}50%{transform:scale(1.2)}}
`;

export function UnsupportedHead() {
  return (
    <>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, no user input */}
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static ES5 feature check, no user input */}
      <script dangerouslySetInnerHTML={{ __html: CHECK }} />
    </>
  );
}

export function UnsupportedBody() {
  return (
    <div id="rehat-old">
      <div className="ph">
        <span className="ey l" />
        <span className="ey r" />
        <span className="mo" />
        <span className="x">!</span>
      </div>
      <h1>Browser ini udah terlalu lama</h1>
      <div className="ar">&#x21bb;</div>
      <p>Update Chrome atau Firefox,</p>
      <p>atau buka di HP lain.</p>
    </div>
  );
}
