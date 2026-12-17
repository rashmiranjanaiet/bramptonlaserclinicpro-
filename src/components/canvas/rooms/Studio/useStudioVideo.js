import { mediaUrl } from '../../../../config/media';
import { useEffect, useState } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

const posterUrl = '/clinical-studies/rose-loop.jpg';
useTexture.preload(posterUrl);

// The clip already contains the forward and reverse passes. Decoding stays
// sequential even on mobile browsers without negative playback rates.
export default function useStudioVideo(active) {
    const poster = useTexture(posterUrl);
    const [frame, setFrame] = useState(null);

    useEffect(() => {
        if (!active) return;
        const video = document.createElement('video');
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.src = mediaUrl('/clinical-studies/rose-loop.mp4');
        const texture = new THREE.VideoTexture(video);
        texture.colorSpace = THREE.SRGBColorSpace;
        function play() {
            if (document.hidden) video.pause();
            else video.play().catch(() => {}); // Keep poster until playback is permitted.
        }
        video.onplaying = () => setFrame(texture);
        video.onerror = () => setFrame(null);
        document.addEventListener('visibilitychange', play);
        window.addEventListener('pointerdown', play);
        play();
        return () => {
            document.removeEventListener('visibilitychange', play);
            window.removeEventListener('pointerdown', play);
            video.onplaying = video.onerror = null;
            video.pause();
            video.removeAttribute('src');
            video.load();
            texture.dispose();
        };
    }, [active]);

    return active && frame ? frame : poster;
}
