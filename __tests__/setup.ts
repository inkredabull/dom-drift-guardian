// jsdom returns 0x0 for getBoundingClientRect() by default, which would make
// every element look invisible. Give elements non-zero layout dimensions unless
// a test explicitly overrides getBoundingClientRect() or hides the element.
if (typeof Element !== 'undefined') {
  Element.prototype.getBoundingClientRect = function (): DOMRect {
    return {
      x: 0,
      y: 0,
      width: 100,
      height: 30,
      top: 0,
      right: 100,
      bottom: 30,
      left: 0,
      toJSON: () => ({}),
    };
  };
}
