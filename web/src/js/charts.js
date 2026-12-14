const numberFormat = new Intl.NumberFormat("es-UY", { maximumFractionDigits: 1 });

function contextFor(canvas) {
  if (!canvas) return null;
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(320, canvas.clientWidth || 600);
  const height = Number(canvas.dataset.height) || 250;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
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

export function renderTimeline(canvas, series = []) {
  series = Array.isArray(series) ? series.filter(Boolean) : [];
  const surface = contextFor(canvas);
  if (!surface) return;
  const { context, width, height } = surface;
  const left = 44;
  const right = 16;
  const top = 18;
  const bottom = 30;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  if (!series.length) return;
  const values = series.map((entry) => Number(entry.kda) || 0);
  const maximum = Math.max(1, ...values) * 1.15;

  for (let index = 0; index <= 4; index += 1) {
    const y = top + (chartHeight * index) / 4;
    context.strokeStyle = "#27313F";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(width - right, y);
    context.stroke();
    drawText(context, numberFormat.format(maximum * (1 - index / 4)), left - 8, y + 3, "right");
  }

  const step = chartWidth / series.length;
  const barWidth = Math.max(4, Math.min(24, step * 0.55));
  series.forEach((entry, index) => {
    const value = values[index];
    const barHeight = Math.max(1, (value / maximum) * chartHeight);
    const x = left + step * index + (step - barWidth) / 2;
    const y = top + chartHeight - barHeight;
    context.fillStyle = entry.result === "VICTORIA" ? "#22C55E" : "#EF4444";
    context.beginPath();
    if (typeof context.roundRect === "function") {
      context.roundRect(x, y, barWidth, barHeight, 3);
    } else {
      context.rect(x, y, barWidth, barHeight);
    }
    context.fill();
    if (index % Math.max(1, Math.ceil(series.length / 12)) === 0 || index === series.length - 1) {
      drawText(context, String(index + 1), x + barWidth / 2, height - 10);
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
