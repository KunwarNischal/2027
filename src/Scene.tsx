import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, ContactShadows, Environment, Float, Lightformer, MeshReflectorMaterial, Text3D } from '@react-three/drei'
import { Bloom, DepthOfField, EffectComposer, Vignette } from '@react-three/postprocessing'
import gsap from 'gsap'
import * as THREE from 'three'
import font from 'three/examples/fonts/gentilis_bold.typeface.json'

const mobile = matchMedia('(pointer: coarse)').matches
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const dot = `float d=length(gl_PointCoord-.5); if(d>.5) discard; float a=pow(1.-d*2.,1.6);`
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }

function Stars({ count, spread, size, color, speed }: { count: number; spread: number; size: number; color: string; speed: number }) {
  const data = useMemo(() => ({
    pos: Float32Array.from({ length: count * 3 }, (_, i) => rnd(-spread, spread) * (i % 3 === 1 ? 0.6 : 1) - (i % 3 === 2 ? 6 : 0)),
    seed: Float32Array.from({ length: count }, Math.random),
  }), [count, spread])
  const u = useMemo(() => ({ t: { value: 0 }, c: { value: new THREE.Color(color) } }), [color])
  useFrame(({ clock }) => { u.t.value = clock.elapsedTime })
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
        <bufferAttribute attach="attributes-seed" args={[data.seed, 1]} />
      </bufferGeometry>
      <shaderMaterial {...additive} uniforms={u}
        vertexShader={`attribute float seed; uniform float t; varying float v;
          void main(){ vec3 p=position; p.y=mod(p.y+t*${speed.toFixed(2)}*(.3+seed)+12.,24.)-12.; p.x+=sin(t*.3+seed*20.)*.3;
          v=.35+.65*pow(.5+.5*sin(t*(1.+seed*3.)+seed*50.),2.); vec4 m=modelViewMatrix*vec4(p,1.);
          gl_PointSize=${size.toFixed(1)}*(.5+seed)*(12./-m.z); gl_Position=projectionMatrix*m; }`}
        fragmentShader={`uniform vec3 c; varying float v; void main(){ ${dot} gl_FragColor=vec4(c*1.5,a*v); }`} />
    </points>
  )
}

/* Each spark is drawn several times with a time lag, which makes a glowing streak. */
function Firework({ index }: { index: number }) {
  const ref = useRef<THREE.Points>(null!)
  const age = useRef(-1.2 - index * 0.65)
  const { viewport } = useThree()
  const data = useMemo(() => {
    const sparks = mobile ? 90 : 180, tail = 7
    const dir = new Float32Array(sparks * tail * 3), lag = new Float32Array(sparks * tail)
    for (let i = 0; i < sparks; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(rnd(0.7, 1))
      for (let k = 0; k < tail; k++) { v.toArray(dir, (i * tail + k) * 3); lag[i * tail + k] = k / tail }
    }
    return { dir, lag }
  }, [])
  const u = useMemo(() => ({ t: { value: 0 }, c: { value: new THREE.Color(['#ffc85a', '#fff0c2', '#dce6ff', '#ffb347'][index % 4]) } }), [index])
  const place = (x = rnd(-0.45, 0.45) * viewport.width, y = rnd(0.05, 0.45) * viewport.height) => ref.current.position.set(x, y, -3)
  useLayoutEffect(() => { place() }, [])
  useEffect(() => {
    if (index !== 0) return
    const tap = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button,input')) return
      place((e.clientX / innerWidth - 0.5) * viewport.width * 1.3, (0.5 - e.clientY / innerHeight) * viewport.height * 1.3)
      age.current = 0
    }
    addEventListener('pointerdown', tap)
    return () => removeEventListener('pointerdown', tap)
  }, [viewport.width, viewport.height])
  useFrame((_, dt) => {
    age.current += Math.min(dt, 0.05)
    if (age.current > 3) { age.current = rnd(-0.8, 0); place() }
    u.t.value = age.current
  })
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.dir, 3]} />
        <bufferAttribute attach="attributes-lag" args={[data.lag, 1]} />
      </bufferGeometry>
      <shaderMaterial {...additive} uniforms={u}
        vertexShader={`attribute float lag; uniform float t; varying float v;
          void main(){ float s=max(t-lag*.22,0.); vec3 p=position*3.2*(1.-exp(-2.4*s)); p.y-=.28*s*s;
          v=t<0.?0.:(1.-smoothstep(1.2,2.8,t))*(1.-lag); vec4 m=modelViewMatrix*vec4(p,1.);
          gl_PointSize=(${mobile ? '9.' : '8.'})*(1.-lag*.7)*(12./-m.z); gl_Position=projectionMatrix*m; }`}
        fragmentShader={`uniform vec3 c; varying float v; void main(){ ${dot} gl_FragColor=vec4(c*2.8,a*v); }`} />
    </points>
  )
}

function Trail({ i }: { i: number }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    Array.from({ length: 6 }, (_, k) => new THREE.Vector3((k - 2.5) * 4.5, Math.sin(k * 1.7 + i * 2) * 2 + (i - 1) * 1.6, Math.cos(k + i) * 2 - 4))), 160, 0.018, 6), [i])
  const u = useMemo(() => ({ t: { value: 0 } }), [])
  useFrame(({ clock }) => { u.t.value = clock.elapsedTime * 0.12 + i * 0.37 })
  return (
    <mesh geometry={geo}>
      <shaderMaterial {...additive} uniforms={u}
        vertexShader="varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }"
        fragmentShader="uniform float t; varying vec2 q; void main(){ float h=fract(q.x-t); gl_FragColor=vec4(vec3(2.4,1.7,.7),pow(h,7.)+.05); }" />
    </mesh>
  )
}

function Beam({ x, tilt }: { x: number; tilt: number }) {
  return (
    <mesh position={[x, 2, -5]} rotation-z={tilt}>
      <coneGeometry args={[2.4, 14, 32, 1, true]} />
      <shaderMaterial {...additive} side={THREE.DoubleSide}
        vertexShader="varying vec2 q; varying float f; void main(){ q=uv; vec4 m=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }"
        fragmentShader="varying vec2 q; varying float f; void main(){ gl_FragColor=vec4(.45,.55,1.,pow(f,2.)*q.y*q.y*.13); }" />
    </mesh>
  )
}

function Numerals() {
  const group = useRef<THREE.Group>(null!)
  const { viewport } = useThree()
  const scale = Math.min(1.15, (viewport.width * 0.9) / 6.8, viewport.height / 8)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      group.current.children.forEach((c, i) => {
        gsap.from(c.position, { z: -30, y: -5, duration: 2.4, delay: 0.3 + i * 0.16, ease: 'expo.out' })
        gsap.from(c.rotation, { y: Math.PI * 2, duration: 2.8, delay: 0.3 + i * 0.16, ease: 'power3.out' })
        gsap.from(c.scale, { x: 0, y: 0, z: 0, duration: 1.2, delay: 0.3 + i * 0.16 })
      })
    })
    return () => ctx.revert()
  }, [])
  useFrame(({ clock }) => {
    group.current.rotation.y = Math.sin(clock.elapsedTime * 0.45) * 0.16
    group.current.position.y = viewport.height * 0.25 + Math.sin(clock.elapsedTime * 0.8) * 0.08
  })
  return (
    <group ref={group} scale={scale}>
      {[...'2027'].map((n, i) => (
        <group key={i} position={[(i - 1.5) * 1.72, 0, 0]}>
          <Center>
            <Text3D font={font as never} size={2} height={0.5} curveSegments={mobile ? 8 : 16}
              bevelEnabled bevelThickness={0.09} bevelSize={0.045} bevelSegments={mobile ? 3 : 6}>
              {n}
              <meshStandardMaterial color={i % 2 ? '#e8ecf5' : '#e9bd62'} metalness={1} roughness={0.17} envMapIntensity={1.4} />
            </Text3D>
          </Center>
        </group>
      ))}
    </group>
  )
}

function Rig() {
  const mouse = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const move = (e: PointerEvent) => { mouse.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 } }
    addEventListener('pointermove', move); addEventListener('pointerdown', move)
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerdown', move) }
  }, [])
  useFrame(({ camera, clock }, dt) => {
    const t = clock.elapsedTime, k = calm ? 0 : 1
    camera.position.x = THREE.MathUtils.damp(camera.position.x, k * (mouse.current.x * 2 + Math.sin(t * 0.17) * 0.45), 2.5, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, k * (-mouse.current.y * 1.2 + Math.cos(t * 0.21) * 0.2), 2.5, dt)
    camera.lookAt(0, 0, 0)
  })
  return null
}

function World({ reveal }: { reveal: boolean }) {
  const { viewport } = useThree()
  const edge = viewport.width / 2
  return (
    <>
      <fog attach="fog" args={['#050a1f', 14, 34]} />
      <ambientLight intensity={0.25} />
      <spotLight position={[4, 7, 6]} intensity={180} angle={0.5} penumbra={1} color="#ffe2a8" />
      <pointLight position={[-6, 1, 3]} intensity={50} color="#8fa8ff" />
      {/* studio reflections built locally, so no HDR download */}
      <Environment resolution={256}>
        <Lightformer intensity={4} position={[0, 4, 4]} scale={[10, 2, 1]} color="#fff3d6" />
        <Lightformer intensity={2.5} position={[-5, 0, 2]} scale={[2, 8, 1]} color="#aabfff" />
        <Lightformer intensity={3} position={[5, -1, 2]} scale={[2, 6, 1]} color="#ffd27a" />
        <Lightformer form="ring" intensity={2} position={[0, 0, 8]} scale={4} />
      </Environment>
      <Stars count={mobile ? 700 : 2200} spread={20} size={4} color="#dfe6ff" speed={0.04} />
      <Stars count={mobile ? 450 : 1400} spread={11} size={5} color="#ffc966" speed={0.28} />
      {[0, 1, 2].map(i => <Trail key={i} i={i} />)}
      <Beam x={-5} tilt={0.45} /><Beam x={5} tilt={-0.45} />
      {[[-1, 2.4, -1, 0.5], [1, 1.2, -2, 0.75], [-0.9, -2.2, 0, 0.35], [0.95, -2.5, -1, 0.5], [-0.5, 3.4, -5, 0.8], [0.45, -0.3, -6, 0.6]].map(([x, y, z, r], i) => (
        <Float key={i} speed={calm ? 0 : 1.6} floatIntensity={1.6} rotationIntensity={1}>
          <mesh position={[x * edge, y, z]}>
            <sphereGeometry args={[r * Math.min(1, edge / 4 + 0.3), 48, 48]} />
            <meshPhysicalMaterial color="#b9c8ff" transparent opacity={0.22} roughness={0.03} metalness={0.2}
              clearcoat={1} iridescence={1} envMapIntensity={2.5} depthWrite={false} />
          </mesh>
        </Float>
      ))}
      {reveal && <>
        <Numerals />
        {Array.from({ length: mobile ? 4 : 7 }, (_, i) => <Firework key={i} index={i} />)}
        {mobile
          ? <ContactShadows position={[0, -0.4, 0]} opacity={0.5} scale={12} blur={2.5} far={4} resolution={256} />
          : <mesh rotation-x={-Math.PI / 2} position={[0, -3.6, 0]}>
              <planeGeometry args={[60, 30]} />
              <MeshReflectorMaterial resolution={512} blur={[400, 120]} mixBlur={1} mixStrength={25} mirror={0.6}
                color="#050a1f" metalness={0.7} roughness={0.8} depthScale={1} />
            </mesh>}
      </>}
      <Rig />
    </>
  )
}

export default function Scene({ reveal }: { reveal: boolean }) {
  return (
    <Canvas className="!fixed inset-0" dpr={[1, mobile ? 1.5 : 2]} camera={{ position: [0, 0, 10], fov: 45 }}>
      <World reveal={reveal} />
      <EffectComposer multisampling={mobile ? 0 : 4}>
        <>
          {!mobile && <DepthOfField target={[0, 1, 0]} focalLength={0.03} bokehScale={2.5} />}
          <Bloom mipmapBlur intensity={mobile ? 0.8 : 1.1} luminanceThreshold={0.9} />
          <Vignette darkness={0.65} offset={0.25} />
        </>
      </EffectComposer>
    </Canvas>
  )
}
