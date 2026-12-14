const numberFormat = new Intl.NumberFormat("es-UY", { maximumFractionDigits: 1 });

function contextFor(canvas) {
  if (!canvas) return null;
  const ratio = window.devicePixelRatio || 1;
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(
    1,
    Math.round(bounds.width || canvas.clientWidth || canvas.parentElement?.clientWidth || 600),
  );
  const height = Number(canvas.dataset.height) || 250;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.maxWidth = "100%";
  canvas.style.minWidth = "0";
  canvas.style.height = height + "px";
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

function drawText(context, text, x, y, align = "center") {
  context.textAlign = align;
  context.fillStyle = "#94A3B8";
  context.font = "10px 'JetBrains Mono', monospace";
  context.fillText(text, x, y);
}

export function renderTimeline(canvas, series = [], metric = "kda") {
  series = Array.isArray(series) ? series.filter(Boolean) : [];
  const surface = contextFor(canvas);
  if (!surface) return;

  const { context, width, height } = surface;
  const left = 34;
  const right = 18;
  const top = 24;
  const bottom = 30;
  const chartWidth = Math.max(1, width - left - right);
  const chartHeight = Math.max(1, height - top - bottom);
  if (!series.length) {
    canvas.removeAttribute("title");
    return;
  }

  const metricKeys = {
    kda: "kda",
    cs_per_min: "cs_per_min",
    damage_per_min: "damage_per_min",
  };
  const metricLabels = {
    kda: "KDA",
    cs_per_min: "CS/m",
    damage_per_min: "Daño/m",
    score: "Score",
  };
  const values = series.map((entry) => {
    if (metric !== "score") {
      const key = metricKeys[metric];
      const raw = entry[key] ?? entry.averages?.[key] ?? entry.metrics?.[key];
      const value = Number(raw);
      return Number.isFinite(value) ? value : 0;
    }
    if (entry.score != null || entry.participant_score != null) {
      return Number(entry.score ?? entry.participant_score) || 0;
    }
    const participants = Array.isArray(entry.participants) ? entry.participants : [];
    const primary =
      participants.find((participant) => participant.alias === entry.preferred_alias) ||
      participants.find((participant) => participant.is_acca) ||
      participants[0] ||
      {};
    const kda = Number(primary.kda) || 0;
    const kp = Number(primary.kill_participation_pct) || 0;
    const damage = Number(primary.damage_per_min) || 0;
    const cs = Number(primary.cs_per_min) || 0;
    return Math.max(
      0,
      Math.min(
        100,
        Math.round(kda * 7 + kp * 0.25 + Math.min(damage / 100, 20) + Math.min(cs * 2, 18)),
      ),
    );
  });
  const maximum = Math.max(1, ...values) * 1.25;
  const points = values.map((value, index) => ({
    x:
      left +
      (series.length === 1 ? chartWidth / 2 : (chartWidth * index) / (series.length - 1)),
    y: top + chartHeight - (value / maximum) * chartHeight,
  }));

  const tooltipLabels = values.map((value, index) => {
    const matchDate = series[index].date_utc
      ? new Date(series[index].date_utc).toLocaleDateString("es-UY")
      : "Partida " + (index + 1);
    return matchDate + " · " + metricLabels[metric] + ": " + numberFormat.format(value);
  });
  canvas.title = tooltipLabels.join("\n");
  canvas.__timelinePoints = points;
  canvas.__timelineLabels = tooltipLabels;
  if (!canvas.dataset.timelineTooltip) {
    canvas.dataset.timelineTooltip = "true";
    canvas.addEventListener("pointermove", (event) => {
      const bounds = canvas.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const nearest = (canvas.__timelinePoints || []).reduce((best, point, index, all) => {
        const distance = Math.abs(point.x - x);
        return distance < best.distance ? { index, distance } : best;
      }, { index: 0, distance: Infinity });
      const label = canvas.__timelineLabels?.[nearest.index];
      if (label) canvas.title = label;
    });
    canvas.addEventListener("pointerleave", () => {
      canvas.title = (canvas.__timelineLabels || []).join("\n");
    });
  }

  for (let index = 0; index <= 4; index += 1) {
    const y = top + (chartHeight * index) / 4;
    context.strokeStyle = "rgba(148, 163, 184, 0.16)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(width - right, y);
    context.stroke();
    drawText(
      context,
      numberFormat.format(maximum * (1 - index / 4)),
      left - 7,
      y + 3,
      "right",
    );
  }

  const gradient = context.createLinearGradient(0, top, 0, top + chartHeight);
  gradient.addColorStop(0, "rgba(0, 212, 255, 0.16)");
  gradient.addColorStop(1, "rgba(0, 212, 255, 0.015)");
  context.beginPath();
  context.moveTo(points[0].x, top + chartHeight);
  points.forEach((point) => context.lineTo(point.x, point.y));
  context.lineTo(points[points.length - 1].x, top + chartHeight);
  context.closePath();
  context.fillStyle = gradient;
  context.fill();

  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x, point.y);
      return;
    }
    const previous = points[index - 1];
    const midpoint = (previous.x + point.x) / 2;
    context.bezierCurveTo(midpoint, previous.y, midpoint, point.y, point.x, point.y);
  });
  context.strokeStyle = "#00D4FF";
  context.lineWidth = 2.5;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.stroke();

  if (series.length === 1) {
    context.save();
    context.setLineDash([4, 4]);
    context.strokeStyle = "rgba(0, 212, 255, 0.3)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, points[0].y);
    context.lineTo(width - right, points[0].y);
    context.stroke();
    context.restore();
  }
  points.forEach((point, index) => {
    context.beginPath();
    context.arc(point.x, point.y, series.length === 1 ? 5 : 4, 0, Math.PI * 2);
    context.fillStyle = "#00D4FF";
    context.fill();
    context.strokeStyle = "#0B111B";
    context.lineWidth = 1.5;
    context.stroke();

    if (series.length === 1) {
      context.font = "700 12px 'JetBrains Mono', monospace";
      context.textAlign = "center";
      context.textBaseline = "bottom";
      context.fillStyle = "#E5E7EB";
      context.fillText(numberFormat.format(values[index]), point.x, Math.max(top + 14, point.y - 10));
      context.textBaseline = "alphabetic";
    } else if (
      index % Math.max(1, Math.ceil(series.length / 12)) === 0 ||
      index === series.length - 1
    ) {
      drawText(context, String(index + 1), point.x, height - 8);
    }
  });
}
export function renderRadar(canvas, playerRadar = [], groupAverages = {}, axisLabels = []) {
  playerRadar = Array.isArray(playerRadar) ? playerRadar.filter(Boolean) : [];
  groupAverages = groupAverages && typeof groupAverages === "object" ? groupAverages : {};
  axisLabels = Array.isArray(axisLabels) ? axisLabels : [];
  const surface = contextFor(canvas);
  if (!surface) return;
  const { context, width, height } = surface;
  const axes = [
    "kda",
    "cs_per_min",
    "gold_per_min",
    "damage_per_min",
    "vision_per_min",
    "kill_participation_pct",
  ];
  const values = new Map(
    (playerRadar || []).map((entry) => [
      String(entry.metric).toLowerCase(),
      Number(entry.value) || 0,
    ]),
  );
  const player = axes.map((key) => values.get(key) || 0);
  const group = axes.map((key) => Number(groupAverages[key]) || 0);
  const maxima = player.map((value, index) => Math.max(value, group[index], 0.01));
  const normalizedPlayer = player.map((value, index) => Math.min(1, value / maxima[index]));
  const normalizedGroup = group.map((value, index) => Math.min(1, value / maxima[index]));
  const centerX = width / 2;
  const centerY = height / 2 + 4;
  const radius = Math.min(width * 0.28, height * 0.32);
  const point = (index, value) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    return [centerX + Math.cos(angle) * radius * value, centerY + Math.sin(angle) * radius * value];
  };

  for (let ring = 1; ring <= 4; ring += 1) {
    context.beginPath();
    axes.forEach((axis, index) => {
      const [x, y] = point(index, ring / 4);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.strokeStyle = "#27313F";
    context.stroke();
  }

  function polygon(values, color) {
    context.beginPath();
    values.forEach((value, index) => {
      const [x, y] = point(index, value);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.fillStyle = color;
    context.globalAlpha = 0.15;
    context.fill();
    context.globalAlpha = 1;
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
  }

  polygon(normalizedGroup, "#8B5CF6");
  polygon(normalizedPlayer, "#00D4FF");
  axes.forEach((key, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    drawText(
      context,
      axisLabels[index] || key,
      centerX + Math.cos(angle) * (radius + 22),
      centerY + Math.sin(angle) * (radius + 22),
    );
  });
}
