/* DAWWER — تحقق الوش الحي: كاميرا أمامية + وش واحد + فحص إضاءة + لقطة ومعاينة (بدون أي خدمة خارجية) */
(function(){
  const FACE = window.DAWWER_FACE = {};
  let modelsPromise = null;

  function loadScript(src){
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('تعذّر تحميل مكتبة الكشف'));
      document.head.appendChild(s);
    });
  }

  FACE.loadModels = function(){
    if (modelsPromise) return modelsPromise;
    modelsPromise = (async () => {
      if (!window.faceapi) await loadScript('./vendor/face/face-api.min.js');
      const base = './vendor/face/models';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(base),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(base),
        faceapi.nets.faceRecognitionNet.loadFromUri(base)
      ]);
      return true;
    })().catch(err => { modelsPromise = null; throw err; });
    return modelsPromise;
  };

  const eyeOpen = (pts) => {
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const left = d(pts[37], pts[41]) / Math.max(1, d(pts[36], pts[39]));
    const right = d(pts[43], pts[47]) / Math.max(1, d(pts[42], pts[45]));
    return (left + right) / 2;
  };

  /* متوسط الإضاءة جوه منطقة الوش (0 = أسود، 255 = أبيض) */
  function brightness(video, box){
    const c = document.createElement('canvas');
    const w = 64, h = 64;
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', {willReadFrequently: true});
    try {
      ctx.drawImage(video, box.x, box.y, box.width, box.height, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      return sum / (data.length / 4);
    } catch (e) { return 128; }
  }

  FACE.start = function(opts){
    const video = opts.video;
    const statusEl = opts.status;
    const onDone = opts.onDone;
    const onError = opts.onError;
    const onReady = opts.onReady || function(){};
    let stream = null, raf = null, stopped = false, paused = false;
    let latest = null, lastSnapshot = null, latestBox = null;

    const say = (msg) => { if (statusEl) statusEl.textContent = msg; };

    async function stopStream(){
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      if (video) { try { video.srcObject = null; } catch (e) {} }
    }
    async function stop(){
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      await stopStream();
    }

    function snapshot(){
      try {
        const c = document.createElement('canvas');
        c.width = video.videoWidth || 640;
        c.height = video.videoHeight || 480;
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.72);
      } catch (e) { return null; }
    }

    /* صورة الحساب: مربعة، مقصوصة حوالين الوش، 320×320، أقل من 320 كيلوبايت */
    function avatarCrop(box){
      try {
        const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
        if (!box) return null;
        const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
        let side = Math.min(Math.min(vw, vh), box.width * 2.15);
        side = Math.max(side, Math.min(vw, vh) * 0.35);
        let sx = cx - side / 2, sy = cy - side / 2;
        sx = Math.max(0, Math.min(sx, vw - side));
        sy = Math.max(0, Math.min(sy, vh - side));
        const c = document.createElement('canvas');
        c.width = 320; c.height = 320;
        c.getContext('2d').drawImage(video, sx, sy, side, side, 0, 0, 320, 320);
        let q = 0.86;
        let url = c.toDataURL('image/jpeg', q);
        while (url.length > 300 * 1024 && q > 0.4) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
        return url.length > 300 * 1024 ? null : url;
      } catch (e) { return null; }
    }

    async function run(){
      say('بنجهّز الكاميرا…');
      try { await FACE.loadModels(); }
      catch (e) { onError('مقدرناش نحمّل مكتبة الكشف. اتأكد من النت وجرّب تاني.'); return; }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        onError(window.isSecureContext === false
          ? 'الكاميرا مش شغالة لأن الصفحة مش HTTPS. افتح الموقع بـhttps وجرّب تاني.'
          : 'المتصفح ده مش بيدعم الكاميرا. جرّب Chrome أو Safari من موبايلك.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'user', width: {ideal: 640}, height: {ideal: 480}}, audio: false});
      } catch (e) {
        const name = e && e.name;
        const msg = (name === 'NotAllowedError' || name === 'SecurityError')
          ? 'لازم تسمح للموقع يستخدم الكاميرا من إعدادات المتصفح، وبعدين جرّب تاني. (لازم يكون الموقع HTTPS)'
          : name === 'NotFoundError' ? 'مفيش كاميرا متاحة على الجهاز ده.'
          : name === 'NotReadableError' ? 'الكاميرا مشغولة بتطبيق تاني. اقفل التطبيقات التانية وجرّب.'
          : 'مقدرناش نفتح الكاميرا. جرّب تاني.';
        onError(msg);
        return;
      }
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      video.muted = true;
      try { await video.play(); } catch (e) {}
      say('خلّي وشك في النص جوه الدايرة…');

      const options = new faceapi.TinyFaceDetectorOptions({inputSize: 320, scoreThreshold: 0.5});

      const tick = async () => {
        if (stopped) return;
        if (paused) { raf = requestAnimationFrame(tick); return; }
        try {
          const res = await faceapi.detectSingleFace(video, options).withFaceLandmarks(true).withFaceDescriptor();
          if (!res) {
            latest = null; onReady(false);
            say('مفيش وش واضح — قرّب شوية واستقبل الكاميرا.');
          } else {
            const box = res.detection.box;
            const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
            const cx = (box.x + box.width / 2) / vw, cy = (box.y + box.height / 2) / vh;
            const size = box.width / vw;
            const eyes = eyeOpen(res.landmarks.positions);
            const lum = brightness(video, box);
            if (lum < 55) { latest = null; onReady(false); say('النور مش كفاية — قف في مكان مضيء أو خلّي النور قدامك.'); }
            else if (lum > 245) { latest = null; onReady(false); say('النور قوي أوي — ابعد عن الشمس المباشرة شوية.'); }
            else if (cx < 0.28 || cx > 0.72 || cy < 0.22 || cy > 0.78) { latest = null; onReady(false); say('خلّي وشك في النص بالظبط.'); }
            else if (size < 0.2) { latest = null; onReady(false); say('قرّب من الكاميرا شوية.'); }
            else if (eyes < 0.13) { latest = null; onReady(false); say('افتح عينك واستقبل الكاميرا.'); }
            else {
              latest = Array.from(res.descriptor);
              latestBox = {x: box.x, y: box.y, width: box.width, height: box.height};
              onReady(true);
              say('تمام — دوس "التقط الصورة".');
            }
          }
        } catch (e) { /* ignore single-frame errors */ }
        raf = requestAnimationFrame(tick);
      };
      tick();
    }

    run();

    return {
      stop,
      /* بترجع {descriptor, snapshot} لو فيه وش واضح، أو null */
      capture(){
        if (!latest) return null;
        lastSnapshot = snapshot();
        const avatar = avatarCrop(latestBox);
        paused = true;
        return {descriptor: latest, snapshot: lastSnapshot, avatar};
      },
      resume(){
        paused = false;
        latest = null;
        onReady(false);
      },
      use(){
        const desc = latest;
        stop().then(() => onDone(desc));
        return !!desc;
      }
    };
  };

  FACE.distance = function(a, b){
    if (!a || !b || a.length !== b.length) return 1;
    let sum = 0;
    for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; sum += d * d; }
    return Math.sqrt(sum);
  };
})();
