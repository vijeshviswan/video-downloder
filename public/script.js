async function startDownload() {
  const url = document.getElementById("url").value.trim();
  if (!url) return;

  const res = await fetch("/download", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url })
  });

  const { id } = await res.json();

  const box = document.createElement("div");
  box.className = "download";
  box.innerHTML = `
    <img class="thumb" />
    <div class="info">
      <div class="title">Fetching info…</div>
      <div class="bar"><div class="fill"></div></div>
      <div class="percent">0%</div>
    </div>
  `;
  document.getElementById("downloads").appendChild(box);

  const thumb = box.querySelector(".thumb");
  const title = box.querySelector(".title");
  const fill = box.querySelector(".fill");
  const percent = box.querySelector(".percent");

  const es = new EventSource(`/progress/${id}?url=${encodeURIComponent(url)}`);

  es.addEventListener("meta", e => {
    const data = JSON.parse(e.data);
    title.textContent = data.title;
    thumb.src = data.thumbnail;
  });

  es.addEventListener("progress", e => {
    fill.style.width = e.data + "%";
    percent.textContent = e.data + "%";
  });

  es.addEventListener("done", () => {
    percent.textContent = "Completed ✅";
    es.close();
  });
}
