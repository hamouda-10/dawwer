/* DAWWER — تحقق الوش الحي (كاميرا أمامية + وش واحد + liveness + وصف رياضي محلي) */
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
    /* rough eye-aspect-ratio from 68 landmarks */
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const left = d(pts[37], pts[41]) / Math.max(1, d(pts[36], pts[39]));
    const right = d(pts[43], pts[47]) / Math.max(1, d(pts[42], pts[45]));
    return (left + right) / 2;
  };

  FACE.start = function(opts){
    const video = opts.video;
    const statusEl = opts.status;
    const onDone = opts.onDone;
    const onError = opts.onError;
    let stream = null, raf = null, stopped = false;
    let blinked = false, stable = 0, bestDescriptor = null;

    const say = (msg) => { if (statusEl) statusEl.textContent = msg; };

    async function stop(){
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (video) { try { video.srcObject = null; } catch (e) {} }
    }

    async function run(){
      say('بنجهّز الكاميرا…');
      try {
        await FACE.loadModels();
      } catch (e) {
        onError('مقدرناش نحمّل مكتبة الكشف. اتأكد من النت وجرّب تاني.');
        return stop();
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'user', width: {ideal: 640}, height: {ideal: 480}}, audio: false});
      } catch (e) {
        const msg = (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'))
          ? 'لازم تسمح للموقع يستخدم الكاميرا، وبعدين جرّب تاني. (لازم يكون الموقع HTTPS)'
          : (e && e.name === 'NotFoundError') ? 'مفيش كاميرا متاحة على الجهاز ده.'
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
        try {
          const res = await faceapi.detectSingleFace(video, options).withFaceLandmarks(true).withFaceDescriptor();
          if (!res) { stable = 0; say('مش شايفين وش. قرّب شوية واستقبل الكاميرا.'); }
          else {
            const box = res.detection.box;
            const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
            const cx = (box.x + box.width / 2) / vw, cy = (box.y + box.height / 2) / vh;
            const size = box.width / vw;
            const eyes = eyeOpen(res.landmarks.positions);
            if (cx < 0.3 || cx > 0.7 || cy < 0.25 || cy > 0.75) { stable = 0; say('خلّي وشك في النص بالظبط.'); }
            else if (size < 0.22) { stable = 0; say('قرّب من الكاميرا شوية.'); }
            else if (eyes < 0.18) { blinked = true; stable = 0; say('تمام، افتح عينك تاني…'); }
            else if (!blinked) { stable = 0; say('ارمش مرة واحدة عشان نتأكد إنك مش صورة.'); }
            else {
              stable += 1;
              bestDescriptor = Array.from(res.descriptor);
              say(stable >= 2 ? 'تم التحقق ✅' : 'ثبّت لحظة…');
              if (stable >= 2) {
                await stop();
                onDone(bestDescriptor);
                return;
              }
            }
          }
        } catch (e) {
          /* ignore single-frame errors, keep looping */
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    }

    run();
    return {stop};
  };

  /* compare two 128-d descriptors (euclidean distance; < 0.6 = same person) */
  FACE.distance = function(a, b){
    if (!a || !b || a.length !== b.length) return 1;
    let sum = 0;
    for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; sum += d * d; }
    return Math.sqrt(sum);
  };
})();
