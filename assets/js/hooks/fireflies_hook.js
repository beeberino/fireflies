const FirefliesHook = {
  mounted() {
    const canvas = this.el;
    const ctx = canvas.getContext("2d");

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    this._onResize = resize;
    window.addEventListener("resize", resize);

    ctx.fillStyle = "#0a0e1a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    this._ctx = ctx;
  },

  destroyed() {
    window.removeEventListener("resize", this._onResize);
    if (this._rafId) cancelAnimationFrame(this._rafId);
  },
};

export default FirefliesHook;
