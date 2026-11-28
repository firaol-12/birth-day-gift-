import { mockWithVideo } from "./libs/camera-mock.js";
import { CSS3DObject } from "./libs/three.js-r132/examples/jsm/renderers/CSS3DRenderer.js";
const THREE = window.MINDAR.IMAGE.THREE;
THREE.Cache.enabled = false;

document.addEventListener('DOMContentLoaded', () => {
    const landing = document.querySelector('#landing');
    const container = document.querySelector('#ar-container');
    const startBtn = document.querySelector('#start-btn');
    const freezeBtn = document.querySelector('#freeze-btn');
    const photo = document.querySelector('#photo');
    const scanningEl = document.querySelector('#scanning'); // NEW

    // NEW: manual show/hide of the scanning banner (same idea as the restaurant project)
    const showScanning = () => scanningEl.classList.remove('hidden');
    const hideScanning = () => scanningEl.classList.add('hidden');

    // ---------- IMAGE SLIDER ----------
    const slides = document.querySelector('#slides');
    const slideCount = slides.children.length;
    let slideIndex = 0;
    const showSlide = (index) => {
        slideIndex = (index + slideCount) % slideCount;
        slides.style.transform = `translateX(-${slideIndex * 100}%)`;
    };
    document.querySelector('#prev-btn').addEventListener('click', () => showSlide(slideIndex - 1));
    document.querySelector('#next-btn').addEventListener('click', () => showSlide(slideIndex + 1));

    // ---------- AUDIO ----------
    const audio = new Audio('./assets/a/music.mp3');
    audio.loop = true;
    audio.preload = 'auto';

    const unlockAudio = () => {
        audio.play()
            .then(() => {
                audio.pause();
                audio.currentTime = 0;
            })
            .catch((err) => console.log('Audio unlock blocked:', err));
    };

    const startAR = async () => {
        // mockWithVideo('./assets/a/mock.mp4');
        landing.remove();
        document.body.classList.add('ar-mode');
        container.classList.remove('hidden');
        showScanning(); // NEW: banner visible as soon as AR opens, until the image is found

        const mindarThree = new window.MINDAR.IMAGE.MindARThree({
            imageTargetSrc: './assets/a/cards.mind',
            container: container,
            uiScanning: "#scanning",
            uiLoading: "no",
        });
        const { renderer, scene, cssRenderer, cssScene, camera } = mindarThree;

        const anchor = mindarThree.addAnchor(0);

        const cssAnchor = mindarThree.addCSSAnchor(0);
        const photoObject = new CSS3DObject(photo);
        photoObject.position.set(0, 0, 0);
        cssAnchor.group.add(photoObject);

        const saved = {
            object: photoObject,
            parent: cssAnchor.group,
            position: photoObject.position.clone(),
            quaternion: photoObject.quaternion.clone(),
            scale: photoObject.scale.clone(),
        };

        let isTargetFound = false;
        let isFrozen = false;

        const updateAudio = () => {
            if (isTargetFound || isFrozen) {
                if (audio.paused) {
                    audio.play().catch((err) => console.log('Audio blocked:', err));
                }
            } else {
                audio.pause();
                audio.currentTime = 0;
            }
        };

        const freeze = () => {
            if (!isTargetFound) return;
            cssScene.attach(photoObject);
            isFrozen = true;
            hideScanning(); // CHANGED: was mindarThree.ui.hideScanning()
            freezeBtn.textContent = 'Unfreeze';
            freezeBtn.classList.add('active');
            updateAudio();
        };

        const unfreeze = () => {
            saved.parent.add(saved.object);
            saved.object.position.copy(saved.position);
            saved.object.quaternion.copy(saved.quaternion);
            saved.object.scale.copy(saved.scale);
            isFrozen = false;
            if (!isTargetFound) {
                showScanning(); // CHANGED: was mindarThree.ui.showScanning()
                photo.style.visibility = 'hidden';
            }
            freezeBtn.textContent = 'Freeze';
            freezeBtn.classList.remove('active');
            updateFreezeBtn();
            updateAudio();
        };

        const updateFreezeBtn = () => {
            freezeBtn.disabled = !isFrozen && !isTargetFound;
        };

        freezeBtn.addEventListener('click', () => (isFrozen ? unfreeze() : freeze()));

        anchor.onTargetFound = () => {
            isTargetFound = true;
            hideScanning(); // NEW: hide banner when the image is found
            updateFreezeBtn();
            updateAudio();
            console.log('Target found');
        };
        anchor.onTargetLost = () => {
            isTargetFound = false;
            updateFreezeBtn();
            updateAudio();
            if (isFrozen) {
                hideScanning(); // keep it hidden while frozen
                // MindAR toggles its own UI right after this callback, so hide again
                setTimeout(hideScanning, 0);
            } else {
                showScanning(); // NEW: show banner again when the image is lost
            }
            console.log('Target lost - Frozen:', isFrozen);
        };

        await mindarThree.start();

        updateFreezeBtn();
        freezeBtn.classList.remove('hidden');

        renderer.setAnimationLoop(() => {
            renderer.render(scene, camera);
            cssRenderer.render(cssScene, camera);
        });
    };

    startBtn.addEventListener('click', async () => {
        startBtn.disabled = true;
        unlockAudio();
        try {
            await startAR();
        } catch (err) {
            console.error(err);
            alert('Could not open the camera. Please allow camera access and try again.');
            location.reload();
        }
    });
});