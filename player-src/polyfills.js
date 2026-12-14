/* FITSCREEN: small replacements for browser features that old TV browsers (e.g. LG webOS, Chrome 38) do not have.
   Plain old JavaScript (ES5) on purpose. Each one is only added when the browser lacks it. */
(function () {
  "use strict";
  if (!Object.assign) {
    Object.assign = function (target) {
      for (var i = 1; i < arguments.length; i++) {
        var src = arguments[i];
        if (src) for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
      }
      return target;
    };
  }
  if (!Array.prototype.find) {
    Array.prototype.find = function (fn, self) {
      for (var i = 0; i < this.length; i++) if (fn.call(self, this[i], i, this)) return this[i];
      return undefined;
    };
  }
  if (!Array.prototype.findIndex) {
    Array.prototype.findIndex = function (fn, self) {
      for (var i = 0; i < this.length; i++) if (fn.call(self, this[i], i, this)) return i;
      return -1;
    };
  }
  if (!Array.from) {
    Array.from = function (list, map) {
      var out = [];
      if (list && typeof list.forEach === "function" && typeof list.length !== "number") {
        list.forEach(function (v) { out.push(v); });
      } else {
        for (var i = 0; i < list.length; i++) out.push(list[i]);
      }
      return map ? out.map(map) : out;
    };
  }
  if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
  if (window.Element && !Element.prototype.closest) {
    Element.prototype.closest = function (sel) {
      var el = this;
      var matches = el.matches || el.webkitMatchesSelector;
      while (el && el.nodeType === 1) {
        if ((el.matches || el.webkitMatchesSelector).call(el, sel)) return el;
        el = el.parentNode;
      }
      return null;
    };
  }
  // Old browsers: video.play() returns nothing instead of a Promise.
  if (window.HTMLMediaElement) {
    var play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      var r = play.apply(this, arguments);
      return r && typeof r.then === "function" ? r : Promise.resolve();
    };
  }
  // Fullscreen with the old "webkit" names.
  var root = document.documentElement;
  if (!root.requestFullscreen && root.webkitRequestFullscreen) {
    Element.prototype.requestFullscreen = function () { this.webkitRequestFullscreen(); return Promise.resolve(); };
    try {
      Object.defineProperty(document, "fullscreenElement", { get: function () { return document.webkitFullscreenElement || null; } });
    } catch (e) {}
  }
  // A small fetch() + Response made with XMLHttpRequest (enough for the player).
  function FakeResponse(body, init) {
    init = init || {};
    var h = init.headers || {};
    this._body = body;
    this.status = init.status === undefined ? 200 : init.status;
    this.ok = this.status >= 200 && this.status < 300;
    this.body = null;
    this.headers = {
      get: function (name) {
        if (typeof h === "function") return h(name);
        for (var k in h) if (k.toLowerCase() === String(name).toLowerCase()) return h[k];
        return null;
      },
    };
    this._init = init;
  }
  FakeResponse.prototype.blob = function () {
    var b = this._body;
    return Promise.resolve(b instanceof Blob ? b : new Blob([b == null ? "" : b]));
  };
  FakeResponse.prototype.text = function () {
    var b = this._body;
    if (!(b instanceof Blob)) return Promise.resolve(b == null ? "" : String(b));
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsText(b);
    });
  };
  FakeResponse.prototype.json = function () { return this.text().then(JSON.parse); };
  FakeResponse.prototype.clone = function () { return new FakeResponse(this._body, this._init); };
  if (!window.Response) window.Response = FakeResponse;
  if (!window.fetch) {
    window.fetch = function (url, opts) {
      opts = opts || {};
      return new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open(opts.method || "GET", String(url), true);
        var hs = opts.headers || {};
        for (var k in hs) xhr.setRequestHeader(k, hs[k]);
        xhr.responseType = "blob";
        xhr.onload = function () {
          resolve(new FakeResponse(xhr.response, { status: xhr.status, headers: function (n) { return xhr.getResponseHeader(n); } }));
        };
        xhr.onerror = function () { reject(new TypeError("Network request failed")); };
        xhr.ontimeout = xhr.onerror;
        xhr.send(opts.body == null ? null : opts.body);
      });
    };
  }
})();
