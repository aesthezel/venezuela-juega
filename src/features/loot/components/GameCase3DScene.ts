import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import gsap from 'gsap';
import type { LootRedeemPlatform, LootUnboxingStage } from '../types';

export interface GameCaseSceneOptions {
    canvas: HTMLCanvasElement;
    prizeTitle: string;
    prizeImageUrl: string;
    prizeLogoUrl?: string;
    platform: LootRedeemPlatform;
    platformLabel: string;
    teaserLabel: string;
    claimMessage: string;
    cardColor: string;
    initialStage: LootUnboxingStage;
    onCaseClick?: () => void;
    onDiscClick?: () => void;
}

interface BurstParticle {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
}

// Fallback dimensions matching the Blender 2:3 game-case.glb
const FALLBACK_CASE_W = 1.94;
const FALLBACK_CASE_H = 2.92;
const FALLBACK_CASE_D = 0.23;
const FALLBACK_HINGE_X = -FALLBACK_CASE_W / 2;

function wrapCanvasText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    maxLines: number
): void {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return;

    const lines: string[] = [];
    let currentLine = '';

    for (const word of words) {
        const candidate = currentLine ? `${currentLine} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
            currentLine = candidate;
        } else {
            if (currentLine) lines.push(currentLine);
            currentLine = word;
            if (lines.length === maxLines - 1) break;
        }
    }
    if (currentLine && lines.length < maxLines) {
        lines.push(currentLine);
    }

    lines.forEach((line, idx) => {
        ctx.fillText(line, x, y + idx * lineHeight);
    });
}

function drawCoverImageCoverFit(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number
): void {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.max(dw / iw, dh / ih);
    const sw = dw / scale;
    const sh = dh / scale;
    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawImageContain(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    cx: number,
    cy: number,
    maxW: number,
    maxH: number
): void {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
}

function resolvePublicAssetUrl(relativePath: string): string {
    const base =
        typeof import.meta !== 'undefined' &&
        import.meta.env &&
        typeof import.meta.env.BASE_URL === 'string'
            ? import.meta.env.BASE_URL
            : '/';
    const normalized = base.endsWith('/') ? base : `${base}/`;
    const cleanRel = relativePath.replace(/^\/+/, '');
    return `${normalized}${cleanRel}`;
}

function resolveModelUrl(): string {
    return resolvePublicAssetUrl('models/game-case.glb');
}

export class GameCase3DScene {
    private canvas: HTMLCanvasElement;
    private renderer: THREE.WebGLRenderer;
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private envRenderTarget: THREE.WebGLRenderTarget | null = null;
    private stage: LootUnboxingStage;
    private accentColorHex: string;
    private accentColor: THREE.Color;
    private shellBaseColor: THREE.Color;
    private onCaseClick?: () => void;
    private onDiscClick?: () => void;

    private caseRoot: THREE.Group;
    private frontHinge: THREE.Object3D;
    private discGroup: THREE.Object3D;
    private discHomePosition = new THREE.Vector3(0.03, -0.04, -0.042);
    private fallbackGroup: THREE.Group | null = null;
    private gltfLoaded = false;

    private frontCoverMaterial: THREE.MeshBasicMaterial;
    private backCoverMaterial: THREE.MeshBasicMaterial;
    private spinePaperMaterial: THREE.MeshBasicMaterial;
    private bookletMaterial: THREE.MeshBasicMaterial;
    private discLabelMaterial: THREE.MeshBasicMaterial;
    private discDataMaterial: THREE.MeshToonMaterial;
    private discClearHubMaterial: THREE.MeshBasicMaterial;
    private discBodyMaterial: THREE.MeshToonMaterial;
    private shellPlasticMaterial: THREE.MeshToonMaterial;
    private trayPlasticMaterial: THREE.MeshToonMaterial;
    private clearSleeveMaterial: THREE.MeshBasicMaterial;
    private toonOutlineMaterial: THREE.LineBasicMaterial;
    private toonGradientMap: THREE.DataTexture;

    private innerGlowLight: THREE.PointLight;
    private backGlowMesh: THREE.Mesh;
    private backGlowMaterial: THREE.MeshBasicMaterial;
    private shockwaveMesh: THREE.Mesh;
    private shockwaveMaterial: THREE.MeshBasicMaterial;

    private mysteryCanvas: HTMLCanvasElement;
    private mysteryCtx: CanvasRenderingContext2D;
    private mysteryTexture: THREE.CanvasTexture;
    private revealedTexture: THREE.CanvasTexture;
    private backCoverTexture: THREE.CanvasTexture;
    private discTexture: THREE.CanvasTexture;
    private spineTexture: THREE.CanvasTexture;
    private bookletTexture: THREE.CanvasTexture;

    private loadedCoverImg: HTMLImageElement | null = null;
    private loadedLogoImg: HTMLImageElement | null = null;
    private loadedBrandLogoImg: HTMLImageElement | null = null;
    private loadedMysteryCoverImg: HTMLImageElement | null = null;
    private mysteryChargeProgress = 0;

    private burstPoints: THREE.Points;
    private burstMaterial: THREE.PointsMaterial;
    private burstParticles: BurstParticle[] = [];
    private burstLife = 0;

    private raycaster = new THREE.Raycaster();
    private pointer = new THREE.Vector2();
    private isDragging = false;
    private hasUserDraggedCover = false;
    private dragDistance = 0;
    private pointerDownX = 0;
    private pointerDownY = 0;
    private prevPointerX = 0;
    private prevPointerY = 0;
    private targetRotX = 0.05;
    private targetRotY = -0.24;

    private clock = new THREE.Clock();
    private rafId: number | null = null;
    private disposed = false;
    private resizeObserver: ResizeObserver | null = null;
    private disposableGeometries: THREE.BufferGeometry[] = [];
    private disposableMaterials: THREE.Material[] = [];
    private disposableTextures: THREE.Texture[] = [];

    private teaserLabel: string;
    private prizeTitle: string;
    private platformLabel: string;
    private claimMessage: string;
    private isMobileViewport: boolean;

    constructor(options: GameCaseSceneOptions) {
        this.canvas = options.canvas;
        this.stage = options.initialStage;
        this.isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
        this.accentColorHex = options.cardColor || '#FFD02B';
        this.accentColor = new THREE.Color(this.accentColorHex);
        // Vibrant translucent Blu-ray sapphire plastic subtly tinted toward the card accent color
        this.shellBaseColor = new THREE.Color(0x2f6bff)
            .lerp(this.accentColor, 0.34)
            .offsetHSL(0, 0.05, 0.04);

        this.onCaseClick = options.onCaseClick;
        this.onDiscClick = options.onDiscClick;
        this.teaserLabel = options.teaserLabel || 'Carcasa Misteriosa';
        this.prizeTitle = options.prizeTitle;
        this.platformLabel = options.platformLabel;
        this.claimMessage = options.claimMessage;

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.NoToneMapping;
        this.renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, this.isMobileViewport ? 1.5 : 2)
        );

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
        this.camera.position.set(0, 0.03, 7.4);

        // Unlit Toon & Stylized lighting: flat ambient base + single crisp cel key light
        const ambient = new THREE.AmbientLight(0xffffff, 0.95);
        const celKeyLight = new THREE.DirectionalLight(0xffffff, 0.6);
        celKeyLight.position.set(3.2, 4.6, 5.4);

        this.innerGlowLight = new THREE.PointLight(this.accentColor.getHex(), 0.25, 7);
        this.innerGlowLight.position.set(0.1, 0, 0.6);

        this.scene.add(ambient, celKeyLight, this.innerGlowLight);

        // 3-step stylized toon gradient map
        const toonSteps = new Uint8Array([115, 195, 255]);
        this.toonGradientMap = new THREE.DataTexture(toonSteps, 3, 1, THREE.RedFormat);
        this.toonGradientMap.minFilter = THREE.NearestFilter;
        this.toonGradientMap.magFilter = THREE.NearestFilter;
        this.toonGradientMap.needsUpdate = true;
        this.disposableTextures.push(this.toonGradientMap);

        // Generate 2:3 canvas textures (512x768 on mobile to cut VRAM ~75%, 1000x1500 on desktop)
        this.mysteryCanvas = document.createElement('canvas');
        this.mysteryCanvas.width = this.isMobileViewport ? 512 : 1000;
        this.mysteryCanvas.height = this.isMobileViewport ? 768 : 1500;
        const mCtx = this.mysteryCanvas.getContext('2d');
        if (!mCtx) {
            throw new Error('2D context unavailable for 3D mystery texture');
        }
        this.mysteryCtx = mCtx;
        this.renderMysteryTexture(0);
        this.mysteryTexture = this.createCanvasTex(this.mysteryCanvas);

        this.revealedTexture = this.createRevealedCoverTexture(null);
        this.backCoverTexture = this.createBackCoverTexture();
        this.discTexture = this.createDiscTexture(null, null);
        this.spineTexture = this.createSpineTexture();
        this.bookletTexture = this.createBookletTexture(null);

        // Shared Unlit Toon & Stylized materials (used by both GLB and procedural fallback)
        const useMysteryInitially = this.stage === 'mystery' || this.stage === 'revealing';

        // Stylized cel-shaded outer shell
        this.shellPlasticMaterial = new THREE.MeshToonMaterial({
            color: this.shellBaseColor,
            gradientMap: this.toonGradientMap,
        });

        // Stylized cel-shaded interior tray, spindle hub, and manual clips
        this.trayPlasticMaterial = new THREE.MeshToonMaterial({
            color: this.shellBaseColor.clone().multiplyScalar(0.58),
            gradientMap: this.toonGradientMap,
        });

        // Subtle stylized clear sleeve highlight
        this.clearSleeveMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.05,
            depthWrite: false,
        });

        // Crisp Unlit printed inserts (100% true color, zero glare)
        this.frontCoverMaterial = new THREE.MeshBasicMaterial({
            map: useMysteryInitially ? this.mysteryTexture : this.revealedTexture,
        });

        this.backCoverMaterial = new THREE.MeshBasicMaterial({
            map: this.backCoverTexture,
        });

        this.spinePaperMaterial = new THREE.MeshBasicMaterial({
            map: this.spineTexture,
        });

        this.bookletMaterial = new THREE.MeshBasicMaterial({
            map: this.bookletTexture,
        });

        // Stylized Optical Disc materials
        this.discBodyMaterial = new THREE.MeshToonMaterial({
            color: 0xd8d2ea,
            gradientMap: this.toonGradientMap,
        });

        this.discClearHubMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
        });

        this.discLabelMaterial = new THREE.MeshBasicMaterial({
            map: this.discTexture,
        });

        this.discDataMaterial = new THREE.MeshToonMaterial({
            color: 0xa9a0c4,
            gradientMap: this.toonGradientMap,
        });

        this.toonOutlineMaterial = new THREE.LineBasicMaterial({
            color: 0x140f22,
            transparent: true,
            opacity: 0.55,
        });

        this.disposableMaterials.push(
            this.shellPlasticMaterial,
            this.trayPlasticMaterial,
            this.clearSleeveMaterial,
            this.frontCoverMaterial,
            this.backCoverMaterial,
            this.spinePaperMaterial,
            this.bookletMaterial,
            this.discBodyMaterial,
            this.discClearHubMaterial,
            this.discLabelMaterial,
            this.discDataMaterial,
            this.toonOutlineMaterial
        );

        // Build immediate fallback hierarchy while /models/game-case.glb loads (~15ms)
        this.caseRoot = new THREE.Group();
        this.frontHinge = new THREE.Group();
        this.discGroup = new THREE.Group();
        this.buildProceduralFallback();
        this.scene.add(this.caseRoot);

        // Load Blender-crafted 3D game case GLB
        this.loadBlenderCaseModel();

        // Load remote cover art (2:3), CD logo (transparent PNG), and local VJ brand logo
        if (options.prizeImageUrl) {
            this.loadRemoteCoverArt(options.prizeImageUrl);
        }
        if (options.prizeLogoUrl) {
            this.loadRemoteDiscLogo(options.prizeLogoUrl);
        }
        this.loadBrandLogo();
        this.loadMysteryCoverArt();

        // Radial glow halo behind the case (pulses on each mystery tap)
        const backGlowTex = this.createBackGlowTexture();
        const backGlowGeo = new THREE.PlaneGeometry(5.6, 5.6);
        this.backGlowMaterial = new THREE.MeshBasicMaterial({
            map: backGlowTex,
            transparent: true,
            opacity: this.stage === 'mystery' ? 0.14 : 0.1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.backGlowMesh = new THREE.Mesh(backGlowGeo, this.backGlowMaterial);
        this.backGlowMesh.position.set(0, 0.02, -0.85);
        this.backGlowMesh.scale.set(0.85, 0.85, 0.85);
        this.scene.add(this.backGlowMesh);
        this.disposableGeometries.push(backGlowGeo);
        this.disposableMaterials.push(this.backGlowMaterial);

        // Shockwave Ring behind the case
        const shockGeo = new THREE.RingGeometry(0.45, 0.62, 64);
        this.shockwaveMaterial = new THREE.MeshBasicMaterial({
            color: this.accentColor.getHex(),
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.shockwaveMesh = new THREE.Mesh(shockGeo, this.shockwaveMaterial);
        this.shockwaveMesh.position.set(0, 0, -0.65);
        this.scene.add(this.shockwaveMesh);
        this.disposableGeometries.push(shockGeo);
        this.disposableMaterials.push(this.shockwaveMaterial);

        // Burst particle system
        const burstCount = 140;
        const burstGeo = new THREE.BufferGeometry();
        const burstPos = new Float32Array(burstCount * 3);
        burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
        this.burstMaterial = new THREE.PointsMaterial({
            color: this.accentColor.getHex(),
            size: 0.075,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.burstPoints = new THREE.Points(burstGeo, this.burstMaterial);
        this.scene.add(this.burstPoints);
        this.disposableGeometries.push(burstGeo);
        this.disposableMaterials.push(this.burstMaterial);

        this.applyCurrentStagePose();
        this.bindEvents();
        this.resize();
        if (typeof document === 'undefined' || !document.hidden) {
            this.animate();
        }
    }

    private createCanvasTex(canvas: HTMLCanvasElement): THREE.CanvasTexture {
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const maxAnisotropy = this.isMobileViewport ? 4 : 8;
        tex.anisotropy = Math.min(maxAnisotropy, this.renderer.capabilities.getMaxAnisotropy());
        tex.flipY = !this.gltfLoaded;
        this.disposableTextures.push(tex);
        return tex;
    }

    private syncAllTextureFlipY(): void {
        const flipY = !this.gltfLoaded;
        const all = [
            this.mysteryTexture,
            this.revealedTexture,
            this.backCoverTexture,
            this.discTexture,
            this.spineTexture,
            this.bookletTexture,
        ];
        for (const tex of all) {
            if (tex.flipY !== flipY) {
                tex.flipY = flipY;
                tex.needsUpdate = true;
            }
        }
    }

    private buildProceduralFallback(): void {
        const fallback = new THREE.Group();
        this.fallbackGroup = fallback;

        const backPlateGeo = new THREE.BoxGeometry(FALLBACK_CASE_W, FALLBACK_CASE_H, 0.05);
        const backPlate = new THREE.Mesh(backPlateGeo, this.shellPlasticMaterial);
        backPlate.position.set(0, 0, -FALLBACK_CASE_D / 2 + 0.025);
        fallback.add(backPlate);

        const spineGeo = new THREE.BoxGeometry(0.06, FALLBACK_CASE_H, FALLBACK_CASE_D);
        const spine = new THREE.Mesh(spineGeo, this.spinePaperMaterial);
        spine.position.set(FALLBACK_HINGE_X + 0.03, 0, 0);
        fallback.add(spine);

        const discWellGeo = new THREE.CircleGeometry(0.92, 48);
        const discWell = new THREE.Mesh(discWellGeo, this.trayPlasticMaterial);
        discWell.position.set(0.03, -0.04, -FALLBACK_CASE_D / 2 + 0.054);
        fallback.add(discWell);

        const discTopGeo = new THREE.RingGeometry(0.24, 0.8, 64);
        const discTop = new THREE.Mesh(discTopGeo, this.discLabelMaterial);
        discTop.position.z = 0.01;

        const discBackGeo = new THREE.RingGeometry(0.24, 0.8, 64);
        const discBack = new THREE.Mesh(discBackGeo, this.discDataMaterial);
        discBack.rotation.y = Math.PI;
        discBack.position.z = -0.01;

        const discHubGeo = new THREE.RingGeometry(0.11, 0.24, 48);
        const discHub = new THREE.Mesh(discHubGeo, this.discClearHubMaterial);

        this.discGroup.add(discTop, discBack, discHub);
        this.discGroup.position.copy(this.discHomePosition);
        fallback.add(this.discGroup);

        this.frontHinge.position.set(FALLBACK_HINGE_X, 0, 0.008);

        const frontPlateGeo = new THREE.BoxGeometry(FALLBACK_CASE_W, FALLBACK_CASE_H, 0.05);
        const frontPlate = new THREE.Mesh(frontPlateGeo, this.shellPlasticMaterial);
        frontPlate.position.set(FALLBACK_CASE_W / 2, 0, 0.07);

        // Exact 2:3 cover paper (1.80 x 2.70)
        const frontCoverGeo = new THREE.PlaneGeometry(1.8, 2.7);
        const frontCoverMesh = new THREE.Mesh(frontCoverGeo, this.frontCoverMaterial);
        frontCoverMesh.position.set(FALLBACK_CASE_W / 2 + 0.02, -0.04, 0.111);

        // Glossy transparent vinyl sleeve offset in front of paper
        const sleeveGeo = new THREE.PlaneGeometry(1.84, 2.74);
        const sleeveMesh = new THREE.Mesh(sleeveGeo, this.clearSleeveMaterial);
        sleeveMesh.position.set(FALLBACK_CASE_W / 2 + 0.02, -0.04, 0.124);
        sleeveMesh.renderOrder = 4;

        const bookletGeo = new THREE.PlaneGeometry(1.6, 2.5);
        const bookletMesh = new THREE.Mesh(bookletGeo, this.bookletMaterial);
        bookletMesh.rotation.y = Math.PI;
        bookletMesh.position.set(FALLBACK_CASE_W / 2, -0.01, 0.04);

        this.frontHinge.add(frontPlate, frontCoverMesh, sleeveMesh, bookletMesh);
        fallback.add(this.frontHinge);
        this.caseRoot.add(fallback);

        this.disposableGeometries.push(
            backPlateGeo,
            spineGeo,
            discWellGeo,
            discTopGeo,
            discBackGeo,
            discHubGeo,
            frontPlateGeo,
            frontCoverGeo,
            sleeveGeo,
            bookletGeo
        );
    }

    private loadBlenderCaseModel(): void {
        const loader = new GLTFLoader();
        loader.load(
            resolveModelUrl(),
            (gltf) => {
                if (this.disposed) return;

                const gltfRoot = gltf.scene.getObjectByName('CaseRoot') ?? gltf.scene;
                const gltfHinge = gltfRoot.getObjectByName('FrontHinge');
                const gltfDisc = gltfRoot.getObjectByName('DiscPivot');
                if (!gltfHinge || !gltfDisc) return;

                // Preserve current hinge/disc animation state if user already clicked before load
                const prevHingeRotY = this.frontHinge.rotation.y;
                const prevDiscWasExtracted = this.stage === 'key_revealed';

                // Remove procedural fallback
                if (this.fallbackGroup) {
                    this.caseRoot.remove(this.fallbackGroup);
                    this.fallbackGroup = null;
                }

                this.gltfLoaded = true;
                this.syncAllTextureFlipY();

                // Assign photorealistic physical materials to every named mesh from Blender
                gltfRoot.traverse((node) => {
                    if (!(node instanceof THREE.Mesh)) return;
                    this.disposableGeometries.push(node.geometry);

                    // Dispose imported default material so we don't leak GPU memory
                    if (Array.isArray(node.material)) {
                        node.material.forEach((m) => m.dispose());
                    } else if (node.material) {
                        node.material.dispose();
                    }

                    switch (node.name) {
                        case 'CaseFrontShell':
                        case 'CaseBackShell':
                        case 'CaseSpineShell':
                            node.material = this.shellPlasticMaterial;
                            node.renderOrder = 1;
                            this.addToonOutline(node);
                            break;
                        case 'DiscTrayBay':
                        case 'DiscSpindleHub':
                        case 'InnerManualClips':
                            node.material = this.trayPlasticMaterial;
                            node.renderOrder = 1;
                            break;
                        case 'PaperInsertFront':
                            node.material = this.frontCoverMaterial;
                            node.renderOrder = 2;
                            break;
                        case 'PaperInsertBack':
                            node.material = this.backCoverMaterial;
                            node.renderOrder = 2;
                            break;
                        case 'PaperInsertSpine':
                            node.material = this.spinePaperMaterial;
                            node.renderOrder = 2;
                            break;
                        case 'InnerBooklet':
                            node.material = this.bookletMaterial;
                            node.renderOrder = 2;
                            break;
                        case 'ClearSleeveFront':
                        case 'ClearSleeveBack':
                        case 'ClearSleeveSpine':
                            node.material = this.clearSleeveMaterial;
                            node.renderOrder = 4;
                            break;
                        case 'DiscBody':
                            node.material = this.discBodyMaterial;
                            node.renderOrder = 2;
                            this.addToonOutline(node);
                            break;
                        case 'DiscClearHub':
                            node.material = this.discClearHubMaterial;
                            node.renderOrder = 3;
                            break;
                        case 'DiscLabelFace':
                            node.material = this.discLabelMaterial;
                            node.renderOrder = 2;
                            break;
                        case 'DiscDataSide':
                            node.material = this.discDataMaterial;
                            node.renderOrder = 2;
                            break;
                        default:
                            node.material = this.shellPlasticMaterial;
                            break;
                    }
                });

                // Attach GLB subtree under this.caseRoot (keeping CaseRoot transforms & GSAP tweens intact)
                gltfRoot.position.set(0, 0, 0);
                gltfRoot.rotation.set(0, 0, 0);
                this.caseRoot.add(gltfRoot);

                this.frontHinge = gltfHinge;
                this.discGroup = gltfDisc;
                this.discHomePosition = gltfDisc.position.clone();

                // Sync pose if already opened/revealed
                this.frontHinge.rotation.y = prevHingeRotY;
                if (prevDiscWasExtracted) {
                    this.discGroup.position.set(-0.45, 0.83, 2.7);
                    this.discGroup.rotation.set(-0.18, 0, Math.PI * 0.2);
                }
                this.applyCurrentStagePose();
            },
            undefined,
            () => {
                /* Keep procedural fallback cleanly if GLB cannot be fetched */
            }
        );
    }

    private addToonOutline(mesh: THREE.Mesh): void {
        const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, 34);
        const outline = new THREE.LineSegments(edgesGeo, this.toonOutlineMaterial);
        outline.renderOrder = 5;
        mesh.add(outline);
        this.disposableGeometries.push(edgesGeo);
    }

    private createBackGlowTexture(): THREE.CanvasTexture {
        const size = this.isMobileViewport ? 256 : 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            const cx = size / 2;
            const cy = size / 2;
            const accentStyle = this.accentColor.getStyle();
            const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, cx);
            grad.addColorStop(0, '#FFFFFF');
            grad.addColorStop(0.22, accentStyle);
            grad.addColorStop(0.55, accentStyle);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, size, size);
        }
        return this.createCanvasTex(canvas);
    }

    private applyCurrentStagePose(): void {
        if (this.stage === 'cover_revealed') {
            this.frontCoverMaterial.map = this.revealedTexture;
            this.frontCoverMaterial.needsUpdate = true;
            this.targetRotY = -0.24;
        } else if (this.stage === 'disc_ready') {
            this.frontCoverMaterial.map = this.revealedTexture;
            this.frontCoverMaterial.needsUpdate = true;
            this.frontHinge.rotation.y = -2.2;
            this.caseRoot.position.x = 0.52;
            this.targetRotY = 0.12;
            this.innerGlowLight.intensity = 1.1;
        } else if (this.stage === 'key_revealed') {
            this.frontCoverMaterial.map = this.revealedTexture;
            this.frontCoverMaterial.needsUpdate = true;
            this.frontHinge.rotation.y = -2.25;
            this.caseRoot.position.set(0.45, -0.25, -2.0);
            this.targetRotX = 0.08;
            this.targetRotY = 0;
            this.discGroup.rotation.set(-0.18, 0, Math.PI * 0.2);
            this.backGlowMaterial.opacity = 0.28;
            this.innerGlowLight.intensity = 0.9;
            this.syncKeyRevealedDiscHeight();
        }
    }

    private loadMysteryCoverArt(): void {
        if (typeof Image === 'undefined') return;
        const img = new Image();
        img.onload = () => {
            if (this.disposed) return;
            this.loadedMysteryCoverImg = img;
            this.renderMysteryTexture(this.mysteryChargeProgress);
            this.mysteryTexture.needsUpdate = true;
        };
        img.src = resolvePublicAssetUrl('images/loot-mystery-cover.webp');
    }

    private renderMysteryTexture(crackProgress: number): void {
        this.mysteryChargeProgress = crackProgress;
        const ctx = this.mysteryCtx;
        const w = 1000;
        const h = 1500;
        const scaleX = this.mysteryCanvas.width / w;
        const scaleY = this.mysteryCanvas.height / h;
        const accentStyle = this.accentColor.getStyle();

        ctx.save();
        ctx.scale(scaleX, scaleY);
        try {
            if (this.loadedMysteryCoverImg) {
                ctx.fillStyle = '#141519';
                ctx.fillRect(0, 0, w, h);
                try {
                    drawCoverImageCoverFit(ctx, this.loadedMysteryCoverImg, 0, 0, w, h);
                } catch {
                    /* fallback to solid fill if drawing fails */
                }

                // Subtle energy shimmer as the player taps toward reveal
                if (crackProgress > 0) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    ctx.globalAlpha = Math.min(0.32, crackProgress * 0.3);
                    const pulse = ctx.createRadialGradient(
                        w * 0.5,
                        h * 0.46,
                        24,
                        w * 0.5,
                        h * 0.46,
                        520
                    );
                    pulse.addColorStop(0, accentStyle);
                    pulse.addColorStop(0.55, '#22D3EE');
                    pulse.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    ctx.fillStyle = pulse;
                    ctx.fillRect(0, 0, w, h);
                    ctx.restore();
                }

                // Subtle paper edge crease highlight along spine side
                const spineCrease = ctx.createLinearGradient(0, 0, 28, 0);
                spineCrease.addColorStop(0, 'rgba(0, 0, 0, 0.24)');
                spineCrease.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
                spineCrease.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = spineCrease;
                ctx.fillRect(0, 0, 28, h);
                return;
            }

            const whiteStyle = new THREE.Color(0xffffff).getStyle();
            const brightIndigo = new THREE.Color(0x2c2344).getStyle();
            const deepViolet = new THREE.Color(0x1c1533).getStyle();

            // Luminous foil-printed mystery cover (bright and crisp, never murky black)
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, brightIndigo);
            grad.addColorStop(0.5, '#1A1B21');
            grad.addColorStop(1, deepViolet);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Radiant ambient backdrop sheen
            ctx.save();
            ctx.globalAlpha = 0.24 + crackProgress * 0.2;
            const sheen = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.42, 540);
            sheen.addColorStop(0, accentStyle);
            sheen.addColorStop(0.45, '#22D3EE');
            sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = sheen;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();

            // Crisp geometric foil pattern
            ctx.save();
            ctx.globalAlpha = 0.12;
            ctx.strokeStyle = '#22D3EE';
            ctx.lineWidth = 2.5;
            for (let i = -h; i < w + h; i += 52) {
                ctx.beginPath();
                ctx.moveTo(i, 0);
                ctx.lineTo(i + h * 0.42, h);
                ctx.stroke();
            }
            ctx.restore();

            // Collector double frame
            ctx.save();
            ctx.strokeStyle = accentStyle;
            ctx.lineWidth = 10;
            ctx.strokeRect(32, 32, w - 64, h - 64);
            ctx.globalAlpha = 0.55;
            ctx.strokeStyle = '#22D3EE';
            ctx.lineWidth = 3;
            ctx.strokeRect(52, 52, w - 104, h - 104);
            ctx.restore();

            // Top edition banner
            ctx.save();
            ctx.fillStyle = accentStyle;
            ctx.fillRect(32, 32, w - 64, 108);
            ctx.fillStyle = '#141519';
            ctx.font = '900 40px Lato, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('VENEZUELA JUEGA · LOOT', w / 2, 100);
            ctx.restore();

            // Central luminous medallion ring
            ctx.save();
            ctx.globalAlpha = 0.24 + crackProgress * 0.35;
            const glow = ctx.createRadialGradient(w / 2, h * 0.45, 32, w / 2, h * 0.45, 290);
            glow.addColorStop(0, accentStyle);
            glow.addColorStop(0.55, '#22D3EE');
            glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.45, 290, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.strokeStyle = accentStyle;
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.45, 195, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = whiteStyle;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(w / 2, h * 0.45, 224, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // Big glowing mystery ?
            ctx.save();
            ctx.fillStyle = '#EDEDEF';
            ctx.shadowColor = accentStyle;
            ctx.shadowBlur = 32 + crackProgress * 36;
            ctx.font = '900 280px Lato, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', w / 2, h * 0.458);
            ctx.restore();

            // Bottom teaser typography
            ctx.save();
            ctx.fillStyle = '#EDEDEF';
            ctx.font = '900 48px Lato, system-ui, sans-serif';
            ctx.textAlign = 'center';
            wrapCanvasText(ctx, this.teaserLabel.toUpperCase(), w / 2, h * 0.77, w - 140, 58, 2);

            ctx.fillStyle = '#22D3EE';
            ctx.font = '800 30px Lato, system-ui, sans-serif';
            ctx.fillText('TOCA PARA DESBLOQUEAR TU PREMIO', w / 2, h * 0.895);
            ctx.restore();
        } finally {
            ctx.restore();
        }
    }

    private createRevealedCoverTexture(img: HTMLImageElement | null): THREE.CanvasTexture {
        // Exact 2:3 aspect ratio (512x768 on mobile, 1000x1500 high-DPI on desktop)
        const canvas = document.createElement('canvas');
        canvas.width = this.isMobileViewport ? 512 : 1000;
        canvas.height = this.isMobileViewport ? 768 : 1500;
        const ctx = canvas.getContext('2d');
        const accentStyle = this.accentColor.getStyle();

        if (ctx) {
            const w = 1000;
            const h = 1500;
            ctx.save();
            ctx.scale(canvas.width / w, canvas.height / h);

            if (img) {
                // Full-bleed edge-to-edge 2:3 game cover art just like a real printed insert
                ctx.fillStyle = '#1A1B21';
                ctx.fillRect(0, 0, w, h);
                try {
                    drawCoverImageCoverFit(ctx, img, 0, 0, w, h);
                } catch {
                    /* fallback below if tainted */
                }

                // Subtle paper edge crease highlight along spine side
                const spineCrease = ctx.createLinearGradient(0, 0, 28, 0);
                spineCrease.addColorStop(0, 'rgba(0, 0, 0, 0.24)');
                spineCrease.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
                spineCrease.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = spineCrease;
                ctx.fillRect(0, 0, 28, h);
            } else {
                // Luminous collector cover fallback when no cover image URL is set
                const bg = ctx.createLinearGradient(0, 0, w, h);
                bg.addColorStop(0, '#23252D');
                bg.addColorStop(0.55, '#1A1B21');
                bg.addColorStop(1, '#141519');
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, w, h);

                ctx.save();
                ctx.globalAlpha = 0.35;
                const orb = ctx.createRadialGradient(w / 2, h * 0.44, 40, w / 2, h * 0.44, 420);
                orb.addColorStop(0, accentStyle);
                orb.addColorStop(0.55, '#2F6BFF');
                orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = orb;
                ctx.fillRect(0, 0, w, h);
                ctx.restore();

                ctx.fillStyle = accentStyle;
                ctx.fillRect(0, 0, w, 118);
                ctx.fillStyle = '#141519';
                ctx.font = '900 42px Lato, system-ui, sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText(this.platformLabel.toUpperCase(), 52, 74);
                ctx.textAlign = 'right';
                ctx.font = '900 30px Lato, system-ui, sans-serif';
                ctx.fillText('EDICIÓN SORTEO', w - 52, 72);

                ctx.textAlign = 'center';
                ctx.fillStyle = '#EDEDEF';
                ctx.font = '900 72px Lato, system-ui, sans-serif';
                wrapCanvasText(ctx, this.prizeTitle, w / 2, h * 0.52, w - 120, 86, 4);

                ctx.fillStyle = accentStyle;
                ctx.font = '900 30px Lato, system-ui, sans-serif';
                ctx.fillText('VENEZUELA JUEGA · DIGITAL KEY', w / 2, h - 68);

                ctx.strokeStyle = accentStyle;
                ctx.lineWidth = 10;
                ctx.strokeRect(5, 5, w - 10, h - 10);
            }
            ctx.restore();
        }

        return this.createCanvasTex(canvas);
    }

    private createBackCoverTexture(): THREE.CanvasTexture {
        const canvas = document.createElement('canvas');
        canvas.width = this.isMobileViewport ? 512 : 768;
        canvas.height = this.isMobileViewport ? 768 : 1152;
        const ctx = canvas.getContext('2d');
        const accentStyle = this.accentColor.getStyle();

        if (ctx) {
            const w = 768;
            const h = 1152;
            ctx.save();
            ctx.scale(canvas.width / w, canvas.height / h);

            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, '#23252D');
            grad.addColorStop(0.6, '#1A1B21');
            grad.addColorStop(1, '#141519');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Top stripe
            ctx.fillStyle = accentStyle;
            ctx.fillRect(0, 0, w, 92);
            ctx.fillStyle = '#141519';
            ctx.font = '900 30px Lato, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`VENEZUELA JUEGA · ${this.platformLabel.toUpperCase()}`, w / 2, 58);

            // Center collector details
            ctx.fillStyle = '#EDEDEF';
            ctx.font = '900 44px Lato, system-ui, sans-serif';
            wrapCanvasText(ctx, this.prizeTitle, w / 2, 230, w - 110, 52, 3);

            ctx.fillStyle = '#A1A3AD';
            ctx.font = '700 26px Lato, system-ui, sans-serif';
            wrapCanvasText(ctx, this.claimMessage, w / 2, 450, w - 130, 38, 6);

            // Specs box
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 3;
            ctx.strokeRect(64, h - 320, w - 128, 120);
            ctx.fillStyle = '#22D3EE';
            ctx.font = '800 22px Lato, system-ui, sans-serif';
            ctx.fillText('EDICIÓN COLECCIONISTA DIGITAL · 1 CLAVE ÚNICA', w / 2, h - 252);

            // Fake retail barcode at bottom-right
            ctx.fillStyle = '#EDEDEF';
            ctx.fillRect(w - 256, h - 150, 192, 92);
            ctx.fillStyle = '#141519';
            for (let bx = w - 242; bx < w - 78; bx += 7) {
                const bw = (bx * 13) % 5 === 0 ? 4 : 2;
                ctx.fillRect(bx, h - 138, bw, 68);
            }
            ctx.restore();
        }

        return this.createCanvasTex(canvas);
    }

    private createDiscTexture(
        coverImg: HTMLImageElement | null,
        logoImg: HTMLImageElement | null
    ): THREE.CanvasTexture {
        const canvas = document.createElement('canvas');
        const texSize = this.isMobileViewport ? 512 : 1024;
        canvas.width = texSize;
        canvas.height = texSize;
        const ctx = canvas.getContext('2d');
        const accentStyle = this.accentColor.getStyle();
        const shellStyle = this.shellBaseColor.getStyle();

        if (ctx) {
            const size = 1024;
            ctx.save();
            ctx.scale(texSize / size, texSize / size);
            const cx = size / 2;
            const cy = size / 2;

            // Bright metallic silver-tinted optical disc base
            const baseGrad = ctx.createRadialGradient(cx, cy, 130, cx, cy, 512);
            baseGrad.addColorStop(0, '#A1A3AD');
            baseGrad.addColorStop(0.28, '#EDEDEF');
            baseGrad.addColorStop(0.68, shellStyle);
            baseGrad.addColorStop(1, '#1A1B21');
            ctx.fillStyle = baseGrad;
            ctx.fillRect(0, 0, size, size);

            // Subtle cover art bleed across the printable disc surface (authentic Blu-ray disc print)
            if (coverImg) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(cx, cy, 498, 0, Math.PI * 2);
                ctx.clip();
                ctx.globalAlpha = 0.34;
                try {
                    drawCoverImageCoverFit(ctx, coverImg, 0, 0, size, size);
                } catch {
                    /* ignore tainted cover */
                }
                // Soft light wash so the game logo stays ultra-legible
                const wash = ctx.createRadialGradient(cx, cy * 0.72, 40, cx, cy, 500);
                wash.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
                wash.addColorStop(0.55, 'rgba(0, 0, 0, 0.16)');
                wash.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
                ctx.globalAlpha = 1;
                ctx.fillStyle = wash;
                ctx.fillRect(0, 0, size, size);
                ctx.restore();
            }

            // Conic-like diagonal glossy metallic highlight bands
            ctx.save();
            ctx.globalAlpha = 0.22;
            const gloss = ctx.createLinearGradient(0, 0, size, size);
            gloss.addColorStop(0, 'rgba(255, 255, 255, 0)');
            gloss.addColorStop(0.35, 'rgba(255, 255, 255, 0.85)');
            gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
            gloss.addColorStop(0.7, 'rgba(255, 255, 255, 0.65)');
            gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = gloss;
            ctx.fillRect(0, 0, size, size);
            ctx.restore();

            // Outer collector accent trim ring
            ctx.strokeStyle = accentStyle;
            ctx.lineWidth = 24;
            ctx.beginPath();
            ctx.arc(cx, cy, 474, 0, Math.PI * 2);
            ctx.stroke();

            // Fine inner silver mirror band around spindle hole
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.arc(cx, cy, 178, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = accentStyle;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(cx, cy, 198, 0, Math.PI * 2);
            ctx.stroke();

            // Upper hemisphere: Transparent Game Logo PNG (or crisp title typography)
            if (logoImg) {
                ctx.save();
                ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
                ctx.shadowBlur = 18;
                ctx.shadowOffsetY = 5;
                try {
                    drawImageContain(ctx, logoImg, cx, 260, 560, 215);
                } catch {
                    /* fallback to text if tainted */
                }
                ctx.restore();
            } else {
                ctx.save();
                ctx.fillStyle = '#EDEDEF';
                ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
                ctx.shadowBlur = 14;
                ctx.textAlign = 'center';
                ctx.font = '900 54px Lato, system-ui, sans-serif';
                wrapCanvasText(ctx, this.prizeTitle, cx, 250, 560, 62, 2);
                ctx.restore();
            }

            // Bottom hemisphere: Platform pill + Venezuela Juega edition text
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
            ctx.beginPath();
            ctx.roundRect(cx - 185, 760, 370, 60, 30);
            ctx.fill();
            ctx.strokeStyle = accentStyle;
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = accentStyle;
            ctx.textAlign = 'center';
            ctx.font = '900 32px Lato, system-ui, sans-serif';
            ctx.fillText(this.platformLabel.toUpperCase(), cx, 800);

            ctx.fillStyle = '#EDEDEF';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
            ctx.shadowBlur = 8;
            ctx.font = '800 24px Lato, system-ui, sans-serif';
            ctx.fillText('VENEZUELA JUEGA · COPIA VIRTUAL', cx, 875);
            ctx.restore();
            ctx.restore();
        }

        return this.createCanvasTex(canvas);
    }

    private rebuildDiscTexture(): void {
        const nextTex = this.createDiscTexture(this.loadedCoverImg, this.loadedLogoImg);
        this.discTexture = nextTex;
        this.discLabelMaterial.map = nextTex;
        this.discLabelMaterial.needsUpdate = true;
    }

    private loadRemoteCoverArt(url: string): void {
        if (typeof Image === 'undefined') return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            if (this.disposed) return;
            try {
                // Probe draw to make sure CORS didn't taint canvas before applying
                const probe = document.createElement('canvas');
                probe.width = 4;
                probe.height = 4;
                const pCtx = probe.getContext('2d');
                pCtx?.drawImage(img, 0, 0, 4, 4);
                pCtx?.getImageData(0, 0, 1, 1);

                this.loadedCoverImg = img;
                const nextTex = this.createRevealedCoverTexture(img);
                this.revealedTexture = nextTex;
                if (this.stage !== 'mystery' && this.stage !== 'revealing') {
                    this.frontCoverMaterial.map = this.revealedTexture;
                    this.frontCoverMaterial.needsUpdate = true;
                }
                this.rebuildDiscTexture();
            } catch {
                /* keep procedural fallback if server blocks CORS */
            }
        };
        img.src = url;
    }

    private loadRemoteDiscLogo(url: string): void {
        if (typeof Image === 'undefined') return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            if (this.disposed) return;
            try {
                const probe = document.createElement('canvas');
                probe.width = 4;
                probe.height = 4;
                const pCtx = probe.getContext('2d');
                pCtx?.drawImage(img, 0, 0, 4, 4);
                pCtx?.getImageData(0, 0, 1, 1);

                this.loadedLogoImg = img;
                this.rebuildDiscTexture();
            } catch {
                /* keep crisp title typography if logo host blocks CORS */
            }
        };
        img.src = url;
    }

    private createSpineTexture(): THREE.CanvasTexture {
        const canvas = document.createElement('canvas');
        canvas.width = this.isMobileViewport ? 80 : 160;
        canvas.height = this.isMobileViewport ? 600 : 1200;
        const ctx = canvas.getContext('2d');
        const accentStyle = this.accentColor.getStyle();
        if (ctx) {
            ctx.save();
            ctx.scale(canvas.width / 160, canvas.height / 1200);
            ctx.fillStyle = '#1A1B21';
            ctx.fillRect(0, 0, 160, 1200);
            ctx.fillStyle = accentStyle;
            ctx.fillRect(0, 0, 160, 145);
            ctx.fillStyle = '#141519';
            ctx.font = '900 32px Lato, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('VJ', 80, 86);

            ctx.save();
            ctx.translate(80, 640);
            ctx.rotate(-Math.PI / 2);
            ctx.fillStyle = '#EDEDEF';
            ctx.font = '900 42px Lato, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(this.prizeTitle.slice(0, 28), 0, 14);
            ctx.restore();
            ctx.restore();
        }
        return this.createCanvasTex(canvas);
    }

    private loadBrandLogo(): void {
        if (typeof Image === 'undefined') return;
        const img = new Image();
        img.onload = () => {
            if (this.disposed) return;
            this.loadedBrandLogoImg = img;
            const nextTex = this.createBookletTexture(img);
            this.bookletTexture = nextTex;
            this.bookletMaterial.map = nextTex;
            this.bookletMaterial.needsUpdate = true;
        };
        img.src = resolvePublicAssetUrl('images/vj-logo-white.png');
    }

    private createBookletTexture(brandLogoImg: HTMLImageElement | null): THREE.CanvasTexture {
        const canvas = document.createElement('canvas');
        canvas.width = this.isMobileViewport ? 384 : 640;
        canvas.height = this.isMobileViewport ? 576 : 960;
        const ctx = canvas.getContext('2d');
        const accentStyle = this.accentColor.getStyle();
        if (ctx) {
            ctx.save();
            ctx.scale(canvas.width / 640, canvas.height / 960);
            const bg = ctx.createLinearGradient(0, 0, 640, 960);
            bg.addColorStop(0, '#23252D');
            bg.addColorStop(1, '#141519');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, 640, 960);

            ctx.strokeStyle = accentStyle;
            ctx.lineWidth = 8;
            ctx.strokeRect(26, 26, 588, 908);

            if (brandLogoImg) {
                ctx.save();
                try {
                    drawImageContain(ctx, brandLogoImg, 320, 145, 220, 128);
                } catch {
                    ctx.fillStyle = accentStyle;
                    ctx.font = '900 32px Lato, system-ui, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('VENEZUELA JUEGA', 320, 145);
                }
                ctx.restore();
            } else {
                ctx.fillStyle = accentStyle;
                ctx.font = '900 32px Lato, system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('VENEZUELA JUEGA', 320, 145);
            }

            ctx.fillStyle = '#EDEDEF';
            ctx.font = '900 36px Lato, system-ui, sans-serif';
            ctx.textAlign = 'center';
            wrapCanvasText(ctx, this.prizeTitle, 320, 275, 500, 44, 2);

            ctx.fillStyle = '#A1A3AD';
            ctx.font = '700 28px Lato, system-ui, sans-serif';
            wrapCanvasText(ctx, this.claimMessage, 320, 430, 490, 42, 7);

            ctx.fillStyle = '#22D3EE';
            ctx.font = '800 16px Lato, system-ui, sans-serif';
            ctx.fillText('CLIC AL DISCO PARA VER TU LLAVE DE CANJEO', 320, 845);
            ctx.restore();
        }
        return this.createCanvasTex(canvas);
    }

    private spawnBurst(count: number, speedScale = 1): void {
        this.burstParticles = [];
        const posAttr = this.burstPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i += 1) {
            if (i < count) {
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);
                const spd = (1.6 + Math.random() * 2.8) * speedScale;
                this.burstParticles.push({
                    x: 0,
                    y: 0,
                    z: 0.25,
                    vx: Math.sin(phi) * Math.cos(theta) * spd,
                    vy: Math.sin(phi) * Math.sin(theta) * spd,
                    vz: Math.cos(phi) * spd * 0.7,
                });
                posAttr.setXYZ(i, 0, 0, 0.25);
            } else {
                this.burstParticles.push({ x: 0, y: 0, z: -20, vx: 0, vy: 0, vz: 0 });
                posAttr.setXYZ(i, 0, 0, -20);
            }
        }
        posAttr.needsUpdate = true;
        this.burstLife = 1.0;
        this.burstMaterial.opacity = 1;
    }

    public triggerCrackHit(step: number, totalSteps: number): void {
        const progress = Math.min(1, Math.max(0.1, step / Math.max(1, totalSteps)));
        this.renderMysteryTexture(progress);
        this.mysteryTexture.needsUpdate = true;

        gsap.killTweensOf(this.caseRoot.scale);
        gsap.killTweensOf(this.caseRoot.position);
        gsap.killTweensOf(this.innerGlowLight);
        gsap.killTweensOf(this.backGlowMesh.scale);
        gsap.killTweensOf(this.backGlowMaterial);
        gsap.killTweensOf(this.shockwaveMesh.scale);
        gsap.killTweensOf(this.shockwaveMaterial);

        // Gentle tactile press & bounce (no breaking/shattering)
        gsap.fromTo(
            this.caseRoot.scale,
            { x: 1.045, y: 1.045, z: 1.045 },
            { x: 1, y: 1, z: 1, duration: 0.34, ease: 'power2.out' }
        );
        gsap.fromTo(
            this.caseRoot.position,
            { z: -0.1 },
            { z: 0, duration: 0.32, ease: 'power2.out' }
        );

        // Radiant glow pulse behind the case on every tap
        const peakScale = 1.2 + progress * 0.3;
        const restScale = 0.94 + progress * 0.24;
        const peakOpacity = 0.65 + progress * 0.3;
        const restOpacity = 0.22 + progress * 0.42;

        gsap.fromTo(
            this.backGlowMesh.scale,
            { x: peakScale, y: peakScale, z: peakScale },
            { x: restScale, y: restScale, z: restScale, duration: 0.48, ease: 'power2.out' }
        );
        gsap.fromTo(
            this.backGlowMaterial,
            { opacity: peakOpacity },
            { opacity: restOpacity, duration: 0.52, ease: 'power2.out' }
        );

        // Soft expanding halo ring behind the case
        this.shockwaveMesh.scale.set(0.85, 0.85, 0.85);
        this.shockwaveMaterial.opacity = 0.48;
        gsap.to(this.shockwaveMesh.scale, {
            x: 3.6 + progress * 0.9,
            y: 3.6 + progress * 0.9,
            z: 3.6 + progress * 0.9,
            duration: 0.52,
            ease: 'power2.out',
        });
        gsap.to(this.shockwaveMaterial, {
            opacity: 0,
            duration: 0.52,
            ease: 'power2.out',
        });

        gsap.to(this.innerGlowLight, {
            intensity: 0.35 + progress * 1.15,
            duration: 0.28,
        });
    }

    public playRevealAnimation(onComplete?: () => void): void {
        this.stage = 'revealing';
        this.renderMysteryTexture(1);
        this.mysteryTexture.needsUpdate = true;
        this.spawnBurst(120, 1.25);

        gsap.killTweensOf(this.caseRoot.rotation);
        gsap.killTweensOf(this.shockwaveMesh.scale);
        gsap.killTweensOf(this.shockwaveMaterial);
        gsap.killTweensOf(this.backGlowMesh.scale);
        gsap.killTweensOf(this.backGlowMaterial);

        gsap.fromTo(
            this.backGlowMaterial,
            { opacity: 0.9 },
            { opacity: 0.2, duration: 0.95, ease: 'power2.out' }
        );
        gsap.fromTo(
            this.backGlowMesh.scale,
            { x: 1.55, y: 1.55, z: 1.55 },
            { x: 1.0, y: 1.0, z: 1.0, duration: 0.95, ease: 'power2.out' }
        );

        this.shockwaveMesh.scale.set(0.5, 0.5, 0.5);
        this.shockwaveMaterial.opacity = 0.78;
        gsap.to(this.shockwaveMesh.scale, {
            x: 6.5,
            y: 6.5,
            z: 6.5,
            duration: 0.75,
            ease: 'power3.out',
        });
        gsap.to(this.shockwaveMaterial, {
            opacity: 0,
            duration: 0.75,
            ease: 'power2.out',
        });

        const tl = gsap.timeline({
            onComplete: () => {
                this.stage = 'cover_revealed';
                this.hasUserDraggedCover = false;
                this.caseRoot.rotation.y = -0.24;
                this.targetRotY = -0.24;
                this.targetRotX = 0.05;
                onComplete?.();
            },
        });

        tl.to(this.caseRoot.rotation, {
            y: this.caseRoot.rotation.y + Math.PI,
            duration: 0.38,
            ease: 'power2.in',
            onComplete: () => {
                this.frontCoverMaterial.map = this.revealedTexture;
                this.frontCoverMaterial.needsUpdate = true;
            },
        }).to(this.caseRoot.rotation, {
            y: Math.PI * 2 - 0.24,
            x: 0.05,
            duration: 0.65,
            ease: 'back.out(1.4)',
        });
    }

    public playOpenCaseAnimation(onComplete?: () => void): void {
        this.stage = 'case_opening';
        this.targetRotX = 0.04;
        this.targetRotY = 0.12;

        const tl = gsap.timeline({
            onComplete: () => {
                this.stage = 'disc_ready';
                onComplete?.();
            },
        });

        tl.to(
            this.caseRoot.position,
            { x: 0.54, y: 0, z: 0, duration: 0.65, ease: 'power3.out' },
            0
        )
            .to(
                this.frontHinge.rotation,
                { y: -2.2, duration: 0.85, ease: 'back.out(1.22)' },
                0.08
            )
            .to(
                this.innerGlowLight,
                { intensity: 1.1, duration: 0.6, ease: 'power2.out' },
                0.2
            )
            .to(
                this.backGlowMaterial,
                { opacity: 0.12, duration: 0.6, ease: 'power2.out' },
                0.2
            );
    }

    private getKeyRevealedWorldDiscY(): number {
        const halfHeightAtDisc =
            (this.camera.position.z - 0.7) * Math.tan(THREE.MathUtils.degToRad(17.5));
        const ratio = this.camera.aspect < 0.85 ? 0.5 : 0.27;
        return halfHeightAtDisc * ratio;
    }

    private getKeyRevealedDiscScale(): number {
        return this.camera.aspect < 0.85 ? 1.42 : 1;
    }

    private syncKeyRevealedDiscHeight(): void {
        const worldY = this.getKeyRevealedWorldDiscY();
        const discScale = this.getKeyRevealedDiscScale();
        this.discGroup.position.set(-0.45, worldY - this.caseRoot.position.y, 2.7);
        this.discGroup.scale.setScalar(discScale);
        this.backGlowMesh.position.set(0, worldY, -0.25);
    }

    public playExtractDiscAnimation(onComplete?: () => void): void {
        this.spawnBurst(110, 1.1);
        this.targetRotX = 0.08;
        this.targetRotY = 0;
        const targetCaseY = -0.25;
        const targetWorldDiscY = this.getKeyRevealedWorldDiscY();
        const targetDiscScale = this.getKeyRevealedDiscScale();
        const tl = gsap.timeline({
            onComplete: () => {
                this.stage = 'key_revealed';
                onComplete?.();
            },
        });

        tl.to(
            this.discGroup.position,
            {
                x: -0.45,
                y: targetWorldDiscY - targetCaseY,
                z: 2.7,
                duration: 0.72,
                ease: 'power3.out',
            },
            0
        )
            .to(
                this.discGroup.scale,
                {
                    x: targetDiscScale,
                    y: targetDiscScale,
                    z: targetDiscScale,
                    duration: 0.72,
                    ease: 'power3.out',
                },
                0
            )
            .to(
                this.discGroup.rotation,
                { x: -0.18, y: Math.PI * 2, z: Math.PI * 0.25, duration: 0.9, ease: 'power2.out' },
                0
            )
            .to(
                this.caseRoot.position,
                { x: 0.45, y: targetCaseY, z: -2.0, duration: 0.7, ease: 'power2.inOut' },
                0.1
            )
            .to(
                this.backGlowMesh.position,
                { x: 0, y: targetWorldDiscY, z: -0.25, duration: 0.7, ease: 'power2.out' },
                0.1
            )
            .to(
                this.backGlowMaterial,
                { opacity: 0.28, duration: 0.6, ease: 'power2.out' },
                0.1
            );
    }

    public resetToMystery(): void {
        this.stage = 'mystery';
        this.hasUserDraggedCover = false;
        this.renderMysteryTexture(0);
        this.mysteryTexture.needsUpdate = true;
        this.frontCoverMaterial.map = this.mysteryTexture;
        this.frontCoverMaterial.needsUpdate = true;
        this.targetRotX = 0.05;
        this.targetRotY = -0.24;

        gsap.to(this.frontHinge.rotation, { y: 0, duration: 0.45, ease: 'power2.out' });
        gsap.to(this.caseRoot.position, { x: 0, y: 0, z: 0, duration: 0.45, ease: 'power2.out' });
        gsap.to(this.discGroup.position, {
            x: this.discHomePosition.x,
            y: this.discHomePosition.y,
            z: this.discHomePosition.z,
            duration: 0.45,
            ease: 'power2.out',
        });
        gsap.to(this.discGroup.rotation, { x: 0, y: 0, z: 0, duration: 0.45 });
        gsap.to(this.discGroup.scale, { x: 1, y: 1, z: 1, duration: 0.45 });
        gsap.to(this.innerGlowLight, { intensity: 0.25, duration: 0.4 });
        gsap.to(this.backGlowMesh.position, { x: 0, y: 0.02, z: -0.85, duration: 0.4 });
        gsap.to(this.backGlowMaterial, { opacity: 0.14, duration: 0.4 });
        gsap.to(this.backGlowMesh.scale, { x: 0.85, y: 0.85, z: 0.85, duration: 0.4 });
    }

    private bindEvents(): void {
        this.canvas.addEventListener('pointerdown', this.handlePointerDown);
        window.addEventListener('pointermove', this.handlePointerMove);
        window.addEventListener('pointerup', this.handlePointerUp);
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', this.handleVisibilityChange);
        }

        if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(this.canvas.parentElement);
        }
        window.addEventListener('resize', this.resize);
    }

    private handleVisibilityChange = (): void => {
        if (this.disposed || typeof document === 'undefined') return;
        if (document.hidden) {
            if (this.rafId !== null) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        } else if (this.rafId === null) {
            this.clock.getDelta();
            this.animate();
        }
    };

    private handlePointerDown = (e: PointerEvent): void => {
        this.isDragging = true;
        this.dragDistance = 0;
        this.pointerDownX = e.clientX;
        this.pointerDownY = e.clientY;
        this.prevPointerX = e.clientX;
        this.prevPointerY = e.clientY;
    };

    private handlePointerMove = (e: PointerEvent): void => {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        }

        if (this.isDragging) {
            const dx = e.clientX - this.prevPointerX;
            const dy = e.clientY - this.prevPointerY;
            this.dragDistance += Math.hypot(dx, dy);
            this.prevPointerX = e.clientX;
            this.prevPointerY = e.clientY;

            if (this.stage === 'cover_revealed' || this.stage === 'disc_ready') {
                if (this.dragDistance > 6) {
                    this.hasUserDraggedCover = true;
                }
                this.targetRotY = Math.max(-2.6, Math.min(2.6, this.targetRotY + dx * 0.009));
                this.targetRotX = Math.max(-0.55, Math.min(0.55, this.targetRotX + dy * 0.006));
            }
        } else if (this.stage === 'mystery') {
            this.targetRotY = -0.24 + this.pointer.x * 0.28;
            this.targetRotX = 0.05 - this.pointer.y * 0.18;
        } else if (this.stage === 'cover_revealed' && !this.hasUserDraggedCover) {
            // Subtle hover tilt so the glassy vinyl sleeve catches live studio highlights
            this.targetRotY = -0.24 + this.pointer.x * 0.22;
            this.targetRotX = 0.05 - this.pointer.y * 0.14;
        }
    };

    private handlePointerUp = (e: PointerEvent): void => {
        if (!this.isDragging) return;
        this.isDragging = false;
        const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
        if (moved > 10 || this.dragDistance > 14) return;

        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);

        if (this.stage === 'disc_ready') {
            const discHits = this.raycaster.intersectObject(this.discGroup, true);
            if (discHits.length > 0) {
                this.onDiscClick?.();
                return;
            }
            const trayHits = this.raycaster.intersectObject(this.caseRoot, true);
            if (trayHits.length > 0) {
                this.onDiscClick?.();
                return;
            }
        }

        if (this.stage === 'mystery' || this.stage === 'cover_revealed') {
            const caseHits = this.raycaster.intersectObject(this.caseRoot, true);
            if (caseHits.length > 0) {
                this.onCaseClick?.();
            }
        }
    };

    public resize = (): void => {
        if (this.disposed) return;
        const parent = this.canvas.parentElement;
        const width = parent?.clientWidth || this.canvas.clientWidth || 640;
        const height = parent?.clientHeight || this.canvas.clientHeight || 420;
        if (width <= 0 || height <= 0) return;

        this.camera.aspect = width / height;
        const baseZ = 7.4;
        const aspectFitZ =
            this.camera.aspect < 1.1
                ? 6.8 / Math.max(0.55, this.camera.aspect)
                : baseZ;
        this.camera.position.z = Math.max(baseZ, aspectFitZ);
        this.camera.updateProjectionMatrix();
        const isMobileNow = typeof window !== 'undefined' && window.innerWidth < 768;
        if (isMobileNow !== this.isMobileViewport) {
            this.isMobileViewport = isMobileNow;
            this.renderer.setPixelRatio(
                Math.min(window.devicePixelRatio || 1, this.isMobileViewport ? 1.5 : 2)
            );
        }
        this.renderer.setSize(width, height, false);
        if (this.stage === 'key_revealed') {
            this.syncKeyRevealedDiscHeight();
        }
    };

    private animate = (): void => {
        if (this.disposed || (typeof document !== 'undefined' && document.hidden)) {
            this.rafId = null;
            return;
        }
        this.rafId = requestAnimationFrame(this.animate);

        const dt = Math.min(0.05, this.clock.getDelta());
        const elapsed = this.clock.elapsedTime;

        // Smooth hover / orbit damping
        if (this.stage !== 'revealing') {
            this.caseRoot.rotation.y +=
                (this.targetRotY - this.caseRoot.rotation.y) * Math.min(1, dt * 6);
            this.caseRoot.rotation.x +=
                (this.targetRotX - this.caseRoot.rotation.x) * Math.min(1, dt * 6);
        }

        // Gentle floating levitation
        if (
            this.stage === 'mystery' ||
            this.stage === 'cover_revealed' ||
            this.stage === 'disc_ready'
        ) {
            this.caseRoot.position.y = Math.sin(elapsed * 1.85) * 0.06;
        }

        // Keep CD upright and readable inside tray, gently gleaming; spin once extracted
        if (this.stage === 'disc_ready') {
            this.discGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.08;
        } else if (this.stage === 'key_revealed') {
            this.discGroup.rotation.z += dt * 0.95;
        }

        // Update burst particles
        if (this.burstLife > 0) {
            this.burstLife = Math.max(0, this.burstLife - dt * 1.35);
            this.burstMaterial.opacity = this.burstLife;
            const posAttr = this.burstPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
            for (let i = 0; i < this.burstParticles.length; i += 1) {
                const p = this.burstParticles[i];
                if (p.z < -10) continue;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.z += p.vz * dt;
                p.vy -= 1.8 * dt;
                posAttr.setXYZ(i, p.x, p.y, p.z);
            }
            posAttr.needsUpdate = true;
        }

        this.renderer.render(this.scene, this.camera);
    };

    public dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        gsap.killTweensOf(this.caseRoot.rotation);
        gsap.killTweensOf(this.caseRoot.position);
        gsap.killTweensOf(this.caseRoot.scale);
        gsap.killTweensOf(this.frontHinge.rotation);
        gsap.killTweensOf(this.discGroup.position);
        gsap.killTweensOf(this.discGroup.rotation);
        gsap.killTweensOf(this.discGroup.scale);
        gsap.killTweensOf(this.shockwaveMesh.scale);
        gsap.killTweensOf(this.shockwaveMaterial);
        gsap.killTweensOf(this.backGlowMesh.scale);
        gsap.killTweensOf(this.backGlowMaterial);
        gsap.killTweensOf(this.innerGlowLight);

        this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
        window.removeEventListener('pointermove', this.handlePointerMove);
        window.removeEventListener('pointerup', this.handlePointerUp);
        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        }
        window.removeEventListener('resize', this.resize);
        this.resizeObserver?.disconnect();

        this.envRenderTarget?.dispose();
        this.disposableGeometries.forEach((g) => g.dispose());
        this.disposableMaterials.forEach((m) => m.dispose());
        this.disposableTextures.forEach((t) => t.dispose());
        this.renderer.dispose();
    }
}
