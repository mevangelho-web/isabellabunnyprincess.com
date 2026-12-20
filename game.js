(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var scoreEl = document.getElementById("score");
  var startOverlay = document.getElementById("startOverlay");
  var winOverlay = document.getElementById("winOverlay");
  var playBtn = document.getElementById("playBtn");
  var againBtn = document.getElementById("againBtn");
  var restartBtn = document.getElementById("restartBtn");
  var pad = document.getElementById("pad");

  var W = 960;
  var H = 640;
  var GOAL = 12;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var keys = { up: false, down: false, left: false, right: false };
  var pointerTarget = null;
  var playing = false;
  var won = false;
  var lastTime = 0;
  var sparkles = [];
  var flowers = [];
  var trees = [];
  var acorns = [];
  var collected = 0;

  var bella = {
    x: 480,
    y: 430,
    r: 28,
    facing: 1,
    bob: 0,
    walking: false
  };

  var friend = {
    x: 560,
    y: 455,
    hop: 0,
    facing: -1
  };

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function dist(a, b, c, d) {
    var dx = a - c;
    var dy = b - d;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function resizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeDecor() {
    flowers = [];
    trees = [];
    var i;
    for (i = 0; i < 28; i++) {
      flowers.push({
        x: rand(70, W - 70),
        y: rand(150, H - 50),
        hue: i % 3 === 0 ? "#d9a0c8" : i % 3 === 1 ? "#f0d36a" : "#f4efe2",
        size: rand(3.2, 5.4)
      });
    }
    var spots = [
      [70, 120], [180, 78], [310, 62], [650, 58], [790, 86], [900, 130],
      [48, 280], [40, 430], [70, 560], [900, 300], [920, 470], [860, 580],
      [200, 590], [760, 600]
    ];
    for (i = 0; i < spots.length; i++) {
      trees.push({
        x: spots[i][0],
        y: spots[i][1],
        s: rand(0.86, 1.18),
        sway: rand(0, Math.PI * 2)
      });
    }
  }

  function blocked(x, y) {
    if (x < 58 || x > W - 58 || y < 128 || y > H - 46) return true;
    var i;
    for (i = 0; i < trees.length; i++) {
      var t = trees[i];
      if (dist(x, y, t.x, t.y + 18) < 38 * t.s) return true;
    }
    if (dist(x, y, 480, 118) < 70) return true;
    return false;
  }

  function placeAcorns() {
    acorns = [];
    var tries = 0;
    while (acorns.length < GOAL && tries < 800) {
      tries += 1;
      var x = rand(110, W - 110);
      var y = rand(180, H - 80);
      if (blocked(x, y)) continue;
      if (dist(x, y, bella.x, bella.y) < 70) continue;
      var ok = true;
      var j;
      for (j = 0; j < acorns.length; j++) {
        if (dist(x, y, acorns[j].x, acorns[j].y) < 58) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      acorns.push({
        x: x,
        y: y,
        taken: false,
        bob: rand(0, Math.PI * 2)
      });
    }
  }

  function updateScore() {
    scoreEl.textContent = "Acorns: " + collected + " / " + GOAL;
  }

  function resetGame(startNow) {
    bella.x = 480;
    bella.y = 430;
    bella.facing = 1;
    bella.bob = 0;
    bella.walking = false;
    friend.x = 560;
    friend.y = 455;
    friend.hop = 0;
    friend.facing = -1;
    collected = 0;
    sparkles = [];
    pointerTarget = null;
    won = false;
    placeAcorns();
    updateScore();
    winOverlay.hidden = true;
    pad.hidden = !startNow;
    if (startNow) {
      playing = true;
      startOverlay.hidden = true;
    } else {
      playing = false;
      startOverlay.hidden = false;
    }
  }

  function addSparkle(x, y) {
    var i;
    for (i = 0; i < 10; i++) {
      sparkles.push({
        x: x,
        y: y,
        vx: rand(-40, 40),
        vy: rand(-70, -16),
        life: rand(0.45, 0.8),
        age: 0,
        color: i % 2 ? "#f3cf6b" : "#fff6d8"
      });
    }
  }

  function canvasPoint(evt) {
    var rect = canvas.getBoundingClientRect();
    var src = evt.touches && evt.touches[0] ? evt.touches[0] : evt;
    return {
      x: ((src.clientX - rect.left) / rect.width) * W,
      y: ((src.clientY - rect.top) / rect.height) * H
    };
  }

  function moveBella(dt) {
    var mx = 0;
    var my = 0;
    if (keys.left) mx -= 1;
    if (keys.right) mx += 1;
    if (keys.up) my -= 1;
    if (keys.down) my += 1;

    if (mx || my) {
      pointerTarget = null;
    } else if (pointerTarget) {
      var dx = pointerTarget.x - bella.x;
      var dy = pointerTarget.y - bella.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < 6) {
        pointerTarget = null;
      } else {
        mx = dx / d;
        my = dy / d;
      }
    }

    bella.walking = !!(mx || my);
    if (!bella.walking) return;

    if (mx) bella.facing = mx > 0 ? 1 : -1;
    var speed = 168;
    var nx = bella.x + mx * speed * dt;
    var ny = bella.y + my * speed * dt;
    if (!blocked(nx, bella.y)) bella.x = nx;
    if (!blocked(bella.x, ny)) bella.y = ny;
    bella.x = clamp(bella.x, 58, W - 58);
    bella.y = clamp(bella.y, 128, H - 46);
    bella.bob += dt * 10;
  }

  function followFriend(dt) {
    var tx = bella.x - bella.facing * 46;
    var ty = bella.y + 18;
    friend.x += (tx - friend.x) * Math.min(1, dt * 3.2);
    friend.y += (ty - friend.y) * Math.min(1, dt * 3.2);
    friend.facing = bella.x >= friend.x ? 1 : -1;
    friend.hop += dt * (bella.walking ? 9 : 3.2);
  }

  function collectAcorns() {
    var i;
    for (i = 0; i < acorns.length; i++) {
      var a = acorns[i];
      if (a.taken) continue;
      if (dist(bella.x, bella.y + 8, a.x, a.y) < 36) {
        a.taken = true;
        collected += 1;
        addSparkle(a.x, a.y);
        updateScore();
      }
    }
    if (collected >= GOAL && !won) {
      won = true;
      playing = false;
      pointerTarget = null;
      pad.hidden = true;
      winOverlay.hidden = false;
    }
  }

  function updateSparkles(dt) {
    var next = [];
    var i;
    for (i = 0; i < sparkles.length; i++) {
      var s = sparkles[i];
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 70 * dt;
      if (s.age < s.life) next.push(s);
    }
    sparkles = next;
  }

  function drawGrass(time) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#9fc57a");
    g.addColorStop(0.4, "#86b25e");
    g.addColorStop(1, "#719c4e");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255, 244, 196, 0.2)";
    ctx.beginPath();
    ctx.ellipse(480, 370, 350, 220, 0, 0, Math.PI * 2);
    ctx.fill();

    var i;
    ctx.strokeStyle = "rgba(62, 104, 48, 0.2)";
    ctx.lineWidth = 1.2;
    for (i = 0; i < 90; i++) {
      var x = (i * 137) % W;
      var y = 140 + ((i * 89) % (H - 160));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 3, y - 8, x + 1, y - 14);
      ctx.stroke();
    }

    for (i = 0; i < flowers.length; i++) {
      var f = flowers[i];
      ctx.fillStyle = "#5d8a42";
      ctx.fillRect(f.x - 0.6, f.y, 1.2, 7);
      ctx.fillStyle = f.hue;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f6e7a2";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }

    drawBurrow();
    drawBasket();

    if (!reduceMotion) {
      ctx.fillStyle = "rgba(255, 236, 170, 0.16)";
      ctx.beginPath();
      ctx.ellipse(220 + Math.sin(time / 1800) * 18, 210, 90, 28, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBurrow() {
    ctx.fillStyle = "#5d8a42";
    ctx.beginPath();
    ctx.ellipse(480, 132, 96, 48, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#6b4a2c";
    ctx.beginPath();
    ctx.ellipse(480, 128, 78, 42, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#3d2a1c";
    ctx.beginPath();
    ctx.ellipse(480, 128, 48, 28, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#c9a15a";
    ctx.fillRect(438, 124, 84, 8);
    ctx.fillStyle = "#f7efd8";
    ctx.font = "600 14px Cinzel, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("The Burrow", 480, 78);
  }

  function drawBasket() {
    var x = 168;
    var y = 168;
    ctx.fillStyle = "rgba(70, 48, 24, 0.18)";
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c4924a";
    ctx.beginPath();
    ctx.moveTo(x - 24, y);
    ctx.quadraticCurveTo(x, y + 28, x + 24, y);
    ctx.lineTo(x + 20, y - 8);
    ctx.quadraticCurveTo(x, y + 8, x - 20, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#8a5a22";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 10, 16, Math.PI, 0);
    ctx.stroke();
    var shown = Math.min(collected, 6);
    var i;
    for (i = 0; i < shown; i++) {
      drawAcornShape(x - 12 + (i % 3) * 12, y - 4 - Math.floor(i / 3) * 7, 0.55);
    }
  }

  function drawTree(t, time) {
    var sway = reduceMotion ? 0 : Math.sin(time / 900 + t.sway) * 2.2;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(t.s, t.s);
    ctx.fillStyle = "rgba(50, 36, 18, 0.16)";
    ctx.beginPath();
    ctx.ellipse(0, 28, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(-7, 0, 14, 30);
    ctx.fillStyle = "#3a6432";
    ctx.beginPath();
    ctx.ellipse(sway, -20, 34, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4f8242";
    ctx.beginPath();
    ctx.ellipse(sway - 10, -30, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6aa056";
    ctx.beginPath();
    ctx.ellipse(sway + 12, -26, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c9a15a";
    ctx.beginPath();
    ctx.arc(sway - 8, -16, 2.2, 0, Math.PI * 2);
    ctx.arc(sway + 8, -22, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAcornShape(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#d49245";
    ctx.beginPath();
    ctx.ellipse(0, 5, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f0c27a";
    ctx.beginPath();
    ctx.ellipse(-2.5, 4, 2.4, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a5a28";
    ctx.beginPath();
    ctx.ellipse(0, -4, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6a431c";
    ctx.lineWidth = 1.2;
    for (var n = -6; n <= 6; n += 3) {
      ctx.beginPath();
      ctx.moveTo(n, -7);
      ctx.lineTo(n + 1.5, -1);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.quadraticCurveTo(2, -14, 0, -17);
    ctx.stroke();
    ctx.restore();
  }

  function drawAcorns(time) {
    var i;
    for (i = 0; i < acorns.length; i++) {
      var a = acorns[i];
      if (a.taken) continue;
      var bob = reduceMotion ? 0 : Math.sin(time / 280 + a.bob) * 2.4;
      ctx.fillStyle = "rgba(70, 48, 24, 0.16)";
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 12, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      drawAcornShape(a.x, a.y + bob, 1.7);
    }
  }

  function drawRabbit(x, y, facing, hop) {
    var bounce = reduceMotion ? 0 : Math.abs(Math.sin(hop)) * 8;
    ctx.save();
    ctx.translate(x, y - bounce);
    ctx.scale(facing * 2.05, 2.05);
    ctx.fillStyle = "rgba(50, 36, 18, 0.16)";
    ctx.beginPath();
    ctx.ellipse(0, 18 + bounce / 2.05, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c9a57d";
    ctx.beginPath();
    ctx.ellipse(-1, 7, 15, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d7b48c";
    ctx.beginPath();
    ctx.ellipse(9, -5, 10, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2c4a0";
    ctx.beginPath();
    ctx.ellipse(4, -22, 3.8, 14, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(13, -22, 3.8, 14, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#efc0b6";
    ctx.beginPath();
    ctx.ellipse(4, -22, 1.8, 9, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(13, -22, 1.8, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3f3229";
    ctx.beginPath();
    ctx.arc(13, -6, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4efe2";
    ctx.beginPath();
    ctx.ellipse(-14, 9, 5.5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#5a4318";
    ctx.font = "600 11px Cinzel, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Acorn", x, y + 40);
  }

  function drawBella() {
    var bounce = bella.walking && !reduceMotion ? Math.abs(Math.sin(bella.bob)) * 3.6 : 0;
    ctx.save();
    ctx.translate(bella.x, bella.y - bounce);
    ctx.scale(bella.facing * 2.45, 2.45);

    ctx.fillStyle = "rgba(50, 36, 18, 0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 28 + bounce / 2.45, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#6b3d28";
    ctx.beginPath();
    ctx.ellipse(-6, 24, 4.2, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(6, 24, 4.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f3e6c8";
    ctx.beginPath();
    ctx.moveTo(-15, 20);
    ctx.quadraticCurveTo(0, 27, 15, 20);
    ctx.lineTo(12, -1);
    ctx.quadraticCurveTo(0, -8, -12, -1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(184, 150, 90, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.quadraticCurveTo(0, 8, 10, 4);
    ctx.stroke();

    ctx.fillStyle = "#f0d0ae";
    ctx.beginPath();
    ctx.arc(0, -14, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d45a2c";
    ctx.beginPath();
    ctx.ellipse(-12, -12, 7, 12, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(12, -12, 7, 12, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-8, -4, 5, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(8, -4, 5, 8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -24, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e6c45c";
    ctx.beginPath();
    ctx.ellipse(0, -23, 13.5, 8, 0, Math.PI, 0.05);
    ctx.fill();
    ctx.fillStyle = "#f2d98a";
    ctx.beginPath();
    ctx.ellipse(-8, -40, 4.6, 15, -0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(8, -40, 4.6, 15, 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3c4b6";
    ctx.beginPath();
    ctx.ellipse(-8, -40, 2.2, 10, -0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(8, -40, 2.2, 10, 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4a7ec8";
    ctx.beginPath();
    ctx.ellipse(4.2, -14.5, 2.1, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b211c";
    ctx.beginPath();
    ctx.arc(4.6, -14.4, 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(5.1, -15.1, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c47a62";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(3.2, -10.2, 3.2, 0.15, 1.15);
    ctx.stroke();
    ctx.fillStyle = "#e39a88";
    ctx.beginPath();
    ctx.arc(8.2, -11.2, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c4924a";
    ctx.beginPath();
    ctx.ellipse(-13, 7, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a5a22";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-13, 3, 4, Math.PI, 0);
    ctx.stroke();

    ctx.restore();
  }

  function drawSparkles() {
    var i;
    for (i = 0; i < sparkles.length; i++) {
      var s = sparkles[i];
      ctx.globalAlpha = 1 - s.age / s.life;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPointer() {
    if (!pointerTarget || !playing) return;
    ctx.strokeStyle = "rgba(255, 248, 220, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pointerTarget.x, pointerTarget.y, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  function draw(time) {
    drawGrass(time);
    var i;
    var ordered = trees.slice().sort(function (a, b) { return a.y - b.y; });
    var actors = [
      { y: friend.y, draw: function () { drawRabbit(friend.x, friend.y, friend.facing, friend.hop); } },
      { y: bella.y, draw: function () { drawBella(); } }
    ];
    var ti = 0;
    var ai = 0;
    actors.sort(function (a, b) { return a.y - b.y; });
    drawAcorns(time);
    while (ti < ordered.length || ai < actors.length) {
      if (ai >= actors.length || (ti < ordered.length && ordered[ti].y < actors[ai].y)) {
        drawTree(ordered[ti], time);
        ti += 1;
      } else {
        actors[ai].draw();
        ai += 1;
      }
    }
    drawSparkles();
    drawPointer();
  }

  function tick(time) {
    if (!lastTime) lastTime = time;
    var dt = Math.min(0.033, (time - lastTime) / 1000);
    lastTime = time;
    if (playing) {
      moveBella(dt);
      followFriend(dt);
      collectAcorns();
    } else {
      followFriend(dt * 0.4);
    }
    updateSparkles(dt);
    var i;
    for (i = 0; i < acorns.length; i++) acorns[i].bob += dt;
    draw(time);
    requestAnimationFrame(tick);
  }

  function setKey(dir, on) {
    if (dir === "up" || dir === "down" || dir === "left" || dir === "right") {
      keys[dir] = on;
    }
  }

  window.addEventListener("keydown", function (evt) {
    var map = {
      ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
      w: "up", W: "up", s: "down", S: "down", a: "left", A: "left", d: "right", D: "right"
    };
    if (map[evt.key]) {
      evt.preventDefault();
      if (!playing && startOverlay.hidden === false) return;
      setKey(map[evt.key], true);
    }
  });

  window.addEventListener("keyup", function (evt) {
    var map = {
      ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
      w: "up", W: "up", s: "down", S: "down", a: "left", A: "left", d: "right", D: "right"
    };
    if (map[evt.key]) setKey(map[evt.key], false);
  });

  function walkToEvent(evt) {
    if (!playing) return;
    evt.preventDefault();
    pointerTarget = canvasPoint(evt);
  }

  canvas.addEventListener("pointerdown", walkToEvent);
  canvas.addEventListener("pointermove", function (evt) {
    if (evt.buttons && playing) walkToEvent(evt);
  });
  canvas.addEventListener("touchstart", function (evt) {
    if (playing) evt.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchmove", function (evt) {
    if (playing) evt.preventDefault();
  }, { passive: false });

  playBtn.addEventListener("click", function () {
    resetGame(true);
  });
  againBtn.addEventListener("click", function () {
    resetGame(true);
  });
  restartBtn.addEventListener("click", function () {
    resetGame(true);
  });

  function bindPadButton(btn) {
    var dir = btn.getAttribute("data-dir");
    function on(evt) {
      evt.preventDefault();
      if (!playing) return;
      btn.classList.add("held");
      setKey(dir, true);
    }
    function off(evt) {
      evt.preventDefault();
      btn.classList.remove("held");
      setKey(dir, false);
    }
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointerleave", off);
    btn.addEventListener("pointercancel", off);
    btn.addEventListener("touchstart", function (evt) { evt.preventDefault(); }, { passive: false });
  }

  Array.prototype.forEach.call(pad.querySelectorAll("button"), bindPadButton);

  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();
  makeDecor();
  resetGame(false);
  requestAnimationFrame(tick);
})();
