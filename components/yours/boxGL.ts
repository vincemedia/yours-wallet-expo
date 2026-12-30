import type { ExpoWebGLRenderingContext as GL } from 'expo-gl'
import { mat4 } from 'gl-matrix'

// Measured in the prototype's 146 × 202 × 62 box coordinates. Y points up.
// A single print crosses the front seam and folds over both spines and the top.
const vertex = `
attribute vec2 point;
uniform mat4 matrix;
uniform vec4 rect;
uniform float side;
varying vec2 uv,xy;
void main(){
 if(side==4.){
   xy=(point-.5)*rect.zw;
   gl_Position=matrix*vec4(rect.xy+xy,0.,1.);
   uv=gl_Position.xy;
   return;
 }
 xy=point;
 uv=(rect.xy+vec2(point.x,1.-point.y)*rect.zw)/vec2(446.,592.);
 gl_Position=matrix*vec4(point-.5,0.,1.);
}`
const fragment = `
precision highp float;
varying vec2 uv,xy;
uniform sampler2D sheet;
uniform float light,polish,turn,side;
uniform vec4 footprint;
// Squared distance to a projected edge, including when it turns end-on.
float edgeDistance2(vec2 p,vec2 axis){
 vec2 d=p-axis*clamp(dot(p,axis)/max(dot(axis,axis),.0001),-1.,1.);
 return dot(d,d);
}
float shadow(){
 // Diffuse light spreads further along the ground than up the screen.
 vec2 stretch=vec2(.52,1.);
 vec2 p=(xy-vec2(1.,-1.5))*stretch;
 vec2 a=footprint.xy*stretch, b=footprint.zw*stretch;
 float d2=min(min(edgeDistance2(p-b,a),edgeDistance2(p+b,a)),
              min(edgeDistance2(p-a,b),edgeDistance2(p+a,b)));
 float contact=.48*exp(-d2/16.);
 float penumbra=.34*exp(-d2/210.);
 // Feather at the stage bounds when the enlarged box fills a narrow screen.
 float fade=smoothstep(0.,.11,1.+uv.y)*smoothstep(0.,.16,1.-abs(uv.x));
 return (contact+penumbra)*fade;
}
void main(){
 if(side==4.){
   gl_FragColor=vec4(0.,0.,0.,shadow());
   return;
 }
 vec2 edge=min(xy,1.-xy);
 float seam=min(edge.x,edge.y);
 if(side==2. && xy.y>.926 && length(vec2((xy.x-.5)*146.,(xy.y-1.11)*154.))<26.) discard;
 if(side==3. && length(max(vec2(.0),vec2(7.)-edge*vec2(136.,164.)))>7.)discard;
 vec3 paper=texture2D(sheet,uv).rgb;
 float band=max(0.,1.-abs((xy.x-.5)*.8+xy.y*.4-.2-sin(turn)*1.3));
 float sweep=band*band*band*band*band;
 vec3 ink=paper*light+polish*(.27*sweep+.09*xy.y);
 if(polish>1.) ink+=.16*(1.+cos(6.28*(xy.x+xy.y+turn)+vec3(0.,2.,4.)))*(.4+sweep);
 if(polish>.8) ink+=vec3(.09,.12,.15)*(.5+.5*cos(gl_FragCoord.y*3.14));
 if(!gl_FrontFacing) ink=vec3(.12,.115,.13)+.045*xy.y;
 float rim=1.-smoothstep(.0,.009,seam);
 gl_FragColor=vec4(mix(ink,vec3(.95,.92,.87),rim*(side==3.?.86:.33)),1.);
}`
export type Pose = { yaw: number; pitch: number; open: number; pull: number; polish: number }
export function makeBox(gl: GL, count: number) {
  const program = gl.createProgram()!
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader) ?? 'Deck shader')
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Deck renderer')
  gl.useProgram(program)
  const point = gl.getAttribLocation(program, 'point')
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(point)
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0)
  const [matrix, rect, light, polish, turn, side] = ['matrix', 'rect', 'light', 'polish', 'turn', 'side'].map(k =>
    gl.getUniformLocation(program, k)
  )
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE)
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR)
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  const half = 138,
    width = (half * gl.drawingBufferWidth) / gl.drawingBufferHeight
  const projection = mat4.ortho(mat4.create(), -width, width, -half, half, -500, 500)
  const baseY = -101,
    halfWidth = 73,
    halfDepth = 31
  const footprint = gl.getUniformLocation(program, 'footprint')
  function drawShadow(view: mat4) {
    // Project the bottom face's center and two half-axes into stage units.
    // This also follows the change of scale and position as the lid opens.
    const ax = view[0] * width * halfWidth,
      ay = view[1] * half * halfWidth
    const bx = view[8] * width * halfDepth,
      by = view[9] * half * halfDepth
    const x = (view[12] + baseY * view[4]) * width
    const y = (view[13] + baseY * view[5]) * half
    const w = 2 * (Math.abs(ax) + Math.abs(bx) + 72)
    const h = 2 * (Math.abs(ay) + Math.abs(by) + 38)
    gl.disable(gl.DEPTH_TEST)
    gl.uniformMatrix4fv(matrix, false, projection as Float32Array)
    gl.uniform4f(rect, x, y, w, h)
    gl.uniform4f(footprint, ax, ay, bx, by)
    gl.uniform1f(side, 4)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.enable(gl.DEPTH_TEST)
  }
  function face(
    parent: mat4,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rx: number,
    ry: number,
    u: number,
    v: number,
    shade: number,
    kind = 0
  ) {
    const m = mat4.translate(mat4.create(), parent, [x, y, z])
    if (rx) mat4.rotateX(m, m, rx)
    if (ry) mat4.rotateY(m, m, ry)
    mat4.scale(m, m, [w, h, 1])
    gl.uniformMatrix4fv(matrix, false, m as Float32Array)
    gl.uniform4f(rect, u + 0.5, v + 0.5, w - 1, h - 1)
    gl.uniform1f(light, shade)
    gl.uniform1f(side, kind)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  return {
    texture(uri: string) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, {
        localUri: uri
      } as unknown as TexImageSource)
    },
    draw(p: Pose) {
      const rad = Math.PI / 180
      const lid = Math.min(1, p.open * 1.52),
        lift = Math.max(0, (p.open - 0.6) / 0.4)
      const view = mat4.translate(mat4.create(), projection, [0, -17 * lid, 0])
      const zoom = 1 - lid * 0.07
      mat4.scale(view, view, [zoom, zoom, zoom])
      mat4.rotateX(view, view, (10 + 6 * lid + p.pitch) * rad)
      mat4.rotateY(view, view, (23 - 11 * lid + p.yaw) * rad)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      drawShadow(view)
      gl.uniform1f(polish, p.polish)
      gl.uniform1f(turn, p.yaw * rad - 0.15)
      const cap = mat4.translate(mat4.create(), view, [0, 53, -31])
      mat4.rotateX(cap, cap, -lid * 103 * rad)
      mat4.translate(cap, cap, [0, -53, 31])
      for (const top of [false, true]) {
        const parent = top ? cap : view,
          y = top ? 77 : -24,
          h = top ? 48 : 154,
          v = top ? 62 : 110
        face(parent, 0, y, 31, 146, h, 0, 0, 77, v, 0.98, top ? 1 : 2)
        face(parent, 0, y, -31, 146, h, 0, Math.PI, 300, v - 62, 0.84)
        face(parent, -73, y, 0, 62, h, 0, -Math.PI / 2, 15, v, 0.56)
        face(parent, 73, y, 0, 62, h, 0, Math.PI / 2, 223, v, 0.6)
      }
      face(cap, 0, 101, 0, 146, 62, -Math.PI / 2, 0, 77, 0, 0.76)
      face(view, 0, baseY, 0, halfWidth * 2, halfDepth * 2, Math.PI / 2, 0, 300, 202, 0.48)
      // The opaque lid hides every card when shut.
      for (let i = 0; lid > 0 && i < count; i++) {
        const y = -15 + lift * (30 + i * 3.4) + (i === 0 ? p.pull : 0)
        face(view, 0, y, 23 - i * 10, 136, 164, 0, 0, (i % 3) * 136, 264 + Math.floor(i / 3) * 164, 0.98, 3)
        face(view, 0, y, 22.95 - i * 10, 136, 164, 0, Math.PI, 272, 428, 0.92, 3)
      }
      gl.endFrameEXP()
    }
  }
}
