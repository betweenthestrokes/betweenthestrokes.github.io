const chinese = document.documentElement.lang === "zh-Hans";

// hero.webp is a 552 × 3025 crop starting at (1018, 525) in the 1783 × 4000 artwork.
const scrollCrop = { left: 1018, top: 525, width: 552, height: 3025 };
const artworkSize = { width: 1783, height: 4000 };

const positionControl = document.querySelector("#scroll-position");
const scrollArt = document.querySelector("#scroll-art");
const cropMarker = document.querySelector(".crop-marker");

if (positionControl && scrollArt && cropMarker) {
  cropMarker.style.left = `${100 * scrollCrop.left / artworkSize.width}%`;
  cropMarker.style.width = `${100 * scrollCrop.width / artworkSize.width}%`;

  function moveAlongScroll() {
    const position = Number(positionControl.value);
    scrollArt.style.objectPosition = `50% ${position}%`;
    const scale = Math.max(scrollArt.clientWidth / scrollCrop.width, scrollArt.clientHeight / scrollCrop.height);
    if (!scale) return;
    const visibleHeight = scrollArt.clientHeight / scale;
    const top = scrollCrop.top + (scrollCrop.height - visibleHeight) * position / 100;
    cropMarker.style.top = `${100 * top / artworkSize.height}%`;
    cropMarker.style.height = `${100 * visibleHeight / artworkSize.height}%`;
    cropMarker.hidden = false;
  }

  positionControl.parentElement.hidden = false;
  positionControl.addEventListener("input", moveAlongScroll);
  window.addEventListener("resize", moveAlongScroll);
  moveAlongScroll();
}

const gallery = document.querySelector(".hero-gallery");
const galleryToggle = document.querySelector(".gallery-toggle");
if (gallery) gallery.dataset.motion = "running";
if (gallery && galleryToggle) {
  galleryToggle.hidden = false;
  galleryToggle.addEventListener("click", () => {
    const paused = gallery.dataset.motion === "running";
    gallery.dataset.motion = paused ? "paused" : "running";
    galleryToggle.textContent = chinese
      ? (paused ? "继续播放背景动画" : "暂停背景动画")
      : (paused ? "Resume background" : "Pause background");
  });
}
