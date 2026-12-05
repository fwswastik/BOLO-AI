"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox, ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { BoloTopic } from "@/lib/topics";
import { drawDeviceScreen, SCREEN_H, SCREEN_W, type DeviceScreenMode, type TutorStatus } from "./DeviceScreen";

export type DeviceProps = {
  topics: BoloTopic[]; activeIndex: number; scrollProgress: number; dockProgress: number;
  screenMode: DeviceScreenMode; status: TutorStatus;
  interimTranscript: string; userTranscript: string; explanation: string;
  audioLevels: number[]; audioAvgLevel: number; muted: boolean;
  inView: boolean; reducedMotion: boolean; introReady: boolean; hapticShake: boolean;
  onSelectTopic: (i: number) => void; onWheelStep: (d: number) => void;
  onAccept: () => void; onReset: () => void; onToggleMode: () => void; onToggleMute: () => void;
};

const FZ = 0.36; // z of the device front face

function makeLabel(text: string) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 48;
  const x = c.getContext("2d")!; x.fillStyle = "#1b1b1b"; x.font = "700 30px monospace"; x.textAlign = "center"; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Physical button: moves in on press, emissive flash, hover highlight.
function HwButton({ x, color, label, onPress }: { x: number; color: string; label: string; onPress: () => void }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const press = useRef(0); const hover = useRef(false);
  const labelTex = useMemo(() => makeLabel(label), [label]);
  useFrame(() => {
    press.current *= 0.86;
    if (mesh.current) mesh.current.position.z = FZ + 0.04 - press.current * 0.09 - (hover.current ? 0.015 : 0);
    if (mat.current) mat.current.emissiveIntensity = 0.12 + press.current * 2.2 + (hover.current ? 0.5 : 0);
  });
  return (
    <group>
      <mesh ref={mesh} position={[x, -1.72, FZ + 0.04]}
        onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); press.current = 1; onPress(); }}
        onPointerOver={() => { hover.current = true; document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { hover.current = false; document.body.style.cursor = ""; }}>
        <boxGeometry args={[0.55, 0.3, 0.16]} />
        <meshStandardMaterial ref={mat} color={color} emissive={color} emissiveIntensity={0.12} roughness={0.4} />
      </mesh>
      <mesh position={[x, -2.0, FZ + 0.005]}><planeGeometry args={[0.62, 0.12]} /><meshBasicMaterial map={labelTex} transparent toneMapped={false} /></mesh>
    </group>
  );
}

function Device(props: DeviceProps) {
  const P = useRef(props); P.current = props;
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const ledMat = useRef<THREE.MeshStandardMaterial>(null);
  const sm = useRef({ list: 0, dock: 0, intro: 0, bump: 0 });
  const { viewport, size } = useThree();

  const screen = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = SCREEN_W; canvas.height = SCREEN_H;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return { canvas, ctx: canvas.getContext("2d")!, tex };
  }, []);
  const bolo = useMemo(() => makeLabel("BOLO-1"), []);
  useEffect(() => () => { screen.tex.dispose(); bolo.dispose(); }, [screen, bolo]);

  useFrame((state, dt) => {
    const p = P.current; const s = sm.current; const t = state.clock.elapsedTime;
    const k = 1 - Math.pow(0.001, dt); // frame-rate independent damping
    // List position eases toward the active index (BoloExperience snaps activeIndex from scroll) -> iPod-like snap with easing
    s.list += (p.activeIndex - s.list) * Math.min(1, k * 1.2);
    s.dock += (p.dockProgress - s.dock) * k;
    s.intro += ((p.introReady ? 1 : 0) - s.intro) * Math.min(1, dt * 2.2);
    s.bump *= 0.9;

    // layout: hero (device on right) -> docked (left, centered in the clipped half)
    const desk = size.width >= 1024; const w = viewport.width, h = viewport.height;
    const x = THREE.MathUtils.lerp(desk ? w * 0.2 : 0, desk ? -w * 0.27 : 0, s.dock);
    const y = desk ? 0 : -h * 0.1;
    const sc = Math.min((h * 0.76) / 4.7, (w * 0.7) / 2.8) * (0.4 + 0.6 * Math.min(1, s.intro * 1.1));
    if (outer.current) {
      outer.current.position.set(x + (p.hapticShake ? (Math.random() - 0.5) * 0.08 : 0), y, 0);
      outer.current.scale.setScalar(sc);
    }
    if (inner.current) {
      const float = p.reducedMotion ? 0 : Math.sin(t * 1.2) * 0.08;
      inner.current.position.y = float;
      inner.current.rotation.y += (state.pointer.x * 0.16 - inner.current.rotation.y) * k * 0.6;
      inner.current.rotation.x += (-state.pointer.y * 0.12 - inner.current.rotation.x) * k * 0.6;
      inner.current.rotation.z = (1 - Math.min(1, s.intro)) * 0.5;
    }
    if (wheel.current) wheel.current.rotation.z = -p.scrollProgress * Math.PI * 6 - s.bump;
    if (ledMat.current) {
      const st = p.status;
      ledMat.current.emissiveIntensity = st === "listening" ? 2.2 + p.audioAvgLevel * 3 : st === "thinking" ? (Math.random() > 0.5 ? 2.2 : 0.3)
        : st === "speaking" ? 1.8 + Math.sin(t * 8) * 0.5 : 1 + Math.sin(t * 2) * 0.4;
    }
    // LCD texture
    screen.ctx.save();
    drawDeviceScreen(screen.ctx, {
      topics: p.topics, listPos: s.list, mode: p.screenMode, status: p.status, interim: p.interimTranscript, user: p.userTranscript,
      explanation: p.explanation, levels: p.audioLevels, time: t * 1000,
    });
    screen.ctx.restore();
    screen.tex.needsUpdate = true;
  });

  const onWheelClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!wheel.current) return;
    // use the (un-rotated) parent space so top half = previous, bottom half = next
    const local = wheel.current.parent!.worldToLocal(e.point.clone());
    const up = local.y > 0;
    sm.current.bump += up ? -0.5 : 0.5;
    P.current.onWheelStep(up ? -1 : 1);
  };

  return (
    <group ref={outer}>
      <group ref={inner}>
        <RoundedBox args={[2.6, 4.4, 0.72]} radius={0.3} smoothness={5} castShadow>
          <meshPhysicalMaterial color="#a3a9b1" metalness={0.8} roughness={0.38} clearcoat={0.6} clearcoatRoughness={0.3} />
        </RoundedBox>
        {/* LCD bezel + screen + glass */}
        <mesh position={[0, 0.95, FZ + 0.01]}><boxGeometry args={[2.15, 1.7, 0.05]} /><meshStandardMaterial color="#111" roughness={0.6} /></mesh>
        <mesh position={[0, 0.95, FZ + 0.04]}><planeGeometry args={[1.9, 1.48]} /><meshBasicMaterial map={screen.tex} toneMapped={false} /></mesh>
        <mesh position={[0, 0.95, FZ + 0.045]}><planeGeometry args={[1.9, 1.48]} /><meshPhysicalMaterial transparent opacity={0.1} roughness={0} clearcoat={1} /></mesh>
        {/* LED strip */}
        <mesh position={[0, 1.98, FZ + 0.02]}><boxGeometry args={[1.5, 0.07, 0.05]} />
          <meshStandardMaterial ref={ledMat} color="#7C3AED" emissive="#7C3AED" emissiveIntensity={1} toneMapped={false} /></mesh>
        <mesh position={[0, 1.8, FZ + 0.005]}><planeGeometry args={[0.8, 0.15]} /><meshBasicMaterial map={bolo} transparent toneMapped={false} /></mesh>
        {/* click wheel: ring + ticks rotate with scroll */}
        <group position={[0, -0.7, FZ]}>
          <group ref={wheel}>
            <mesh onClick={onWheelClick} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
              <torusGeometry args={[0.62, 0.2, 24, 64]} /><meshStandardMaterial color="#dde1e6" metalness={0.5} roughness={0.3} />
            </mesh>
            {Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return (
              <mesh key={i} position={[Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.21]} rotation={[0, 0, a - Math.PI / 2]}>
                <boxGeometry args={[0.05, 0.1, 0.03]} /><meshBasicMaterial color={i % 3 ? "#333" : "#FF3D8B"} />
              </mesh>); })}
          </group>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.08]}
            onClick={(e) => { e.stopPropagation(); P.current.onAccept(); }}
            onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
            <cylinderGeometry args={[0.34, 0.34, 0.1, 40]} /><meshStandardMaterial color="#2a2a2a" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
        {/* tactile buttons */}
        <HwButton x={-0.95} color="#B6FF3B" label="ACCEPT" onPress={() => P.current.onAccept()} />
        <HwButton x={-0.32} color="#FF3D8B" label="RESET" onPress={() => P.current.onReset()} />
        <HwButton x={0.32} color="#00E5FF" label="MODE" onPress={() => P.current.onToggleMode()} />
        <HwButton x={0.95} color="#FFE600" label="MUTE" onPress={() => P.current.onToggleMute()} />
        {/* screws */}
        {([[-1.1, 2.0], [1.1, 2.0], [-1.1, -2.0], [1.1, -2.0]] as const).map(([sx, sy], i) => (
          <mesh key={i} position={[sx, sy, FZ + 0.005]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 10]} /><meshStandardMaterial color="#444" metalness={1} roughness={0.3} /></mesh>
        ))}
      </group>
      <ContactShadows position={[0, -2.6, 0]} opacity={0.35} scale={8} blur={2.5} far={4} />
    </group>
  );
}

export const Device3D: React.FC<DeviceProps> = (props) => {
  return (
    <Canvas dpr={[1, 2]} frameloop={props.inView ? "always" : "never"} camera={{ position: [0, 0, 10], fov: 35 }} gl={{ alpha: true, antialias: true }}
      aria-label="BOLO-1 handheld device">
      <ambientLight intensity={0.5} />
      <spotLight position={[4, 6, 8]} intensity={90} angle={0.5} penumbra={0.8} />
      <pointLight position={[-5, 1, -2]} intensity={60} color="#7C3AED" />
      {/* procedural studio reflections (no network needed) */}
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 4]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#a78bfa" position={[-5, 0, 2]} scale={[2, 6, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[5, 1, 3]} scale={[2, 5, 1]} />
      </Environment>
      <Device {...props} />
    </Canvas>
  );
};
