const mask = "url(/favicon.svg?v=4) center / contain no-repeat";

// The CodeMind mark. `mono` paints it in the current text colour, for use inside buttons and labels.
function Logo({ size = 40, mono = false, className = "" }) {
  if (mono) {
    return <span aria-hidden="true" className={`inline-block shrink-0 bg-current ${className}`} style={{ width: size, height: size, mask, WebkitMask: mask }} />;
  }

  return <img src="/favicon.svg?v=4" alt="" width={size} height={size} className={`shrink-0 ${className}`} />;
}

export default Logo;
