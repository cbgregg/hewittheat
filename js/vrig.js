// Character rig runtime, ported from the FBX Animation Viewer: dual-quaternion skinning, the face pads (jaw, lips, cheeks, brows,
// lids and 100 fine points) and the painted-eye shader (lids, blinks, gaze). The per-character values come from the viewer's
// auto-rigger, exported by tools/vrig_export.py into data/vrig/<character>.json. The shader text below is the viewer's own.

const DQS_PARS=`#include <skinning_pars_vertex>
#ifdef USE_SKINNING
vec4 dqsQuat( vec3 c0, vec3 c1, vec3 c2 ) {
	float tr = c0.x + c1.y + c2.z; vec4 q;
	if ( tr > 0.0 ) { float s = sqrt( tr + 1.0 ) * 2.0; q = vec4( ( c1.z - c2.y ) / s, ( c2.x - c0.z ) / s, ( c0.y - c1.x ) / s, 0.25 * s ); }
	else if ( c0.x > c1.y && c0.x > c2.z ) { float s = sqrt( 1.0 + c0.x - c1.y - c2.z ) * 2.0; q = vec4( 0.25 * s, ( c1.x + c0.y ) / s, ( c2.x + c0.z ) / s, ( c1.z - c2.y ) / s ); }
	else if ( c1.y > c2.z ) { float s = sqrt( 1.0 + c1.y - c0.x - c2.z ) * 2.0; q = vec4( ( c1.x + c0.y ) / s, 0.25 * s, ( c2.y + c1.z ) / s, ( c2.x - c0.z ) / s ); }
	else { float s = sqrt( 1.0 + c2.z - c0.x - c1.y ) * 2.0; q = vec4( ( c2.x + c0.z ) / s, ( c2.y + c1.z ) / s, 0.25 * s, ( c0.y - c1.x ) / s ); }
	return q;
}
void dqsAdd( mat4 m, float w, inout vec4 q0, inout vec4 bq, inout vec4 bd, inout float sc, inout bool first ) {
	if ( w <= 0.0 ) return;
	float s = length( m[ 0 ].xyz ); if ( s < 1e-8 ) return;
	vec4 q = dqsQuat( m[ 0 ].xyz / s, m[ 1 ].xyz / s, m[ 2 ].xyz / s );
	vec3 t = m[ 3 ].xyz;
	vec4 d = 0.5 * vec4( q.w * t + cross( t, q.xyz ), - dot( t, q.xyz ) );
	if ( first ) { q0 = q; first = false; } else if ( dot( q0, q ) < 0.0 ) { q = - q; d = - d; }
	bq += w * q; bd += w * d; sc += w * s;
}
mat4 dqsBlend( mat4 a, mat4 b, mat4 c, mat4 d, vec4 w ) {
	vec4 q0 = vec4( 0.0 ); vec4 bq = vec4( 0.0 ); vec4 bd = vec4( 0.0 ); float sc = 0.0; bool first = true;
	dqsAdd( a, w.x, q0, bq, bd, sc, first ); dqsAdd( b, w.y, q0, bq, bd, sc, first ); dqsAdd( c, w.z, q0, bq, bd, sc, first ); dqsAdd( d, w.w, q0, bq, bd, sc, first );
	float l = length( bq );
	if ( l < 1e-6 ) return a * w.x + b * w.y + c * w.z + d * w.w;
	bq /= l; bd /= l; sc /= max( w.x + w.y + w.z + w.w, 1e-6 );
	vec3 t = 2.0 * ( bq.w * bd.xyz - bd.w * bq.xyz + cross( bq.xyz, bd.xyz ) );
	float x = bq.x; float y = bq.y; float z = bq.z; float ww = bq.w;
	return mat4( vec4( sc * vec3( 1.0 - 2.0 * ( y * y + z * z ), 2.0 * ( x * y + ww * z ), 2.0 * ( x * z - ww * y ) ), 0.0 ),
		vec4( sc * vec3( 2.0 * ( x * y - ww * z ), 1.0 - 2.0 * ( x * x + z * z ), 2.0 * ( y * z + ww * x ) ), 0.0 ),
		vec4( sc * vec3( 2.0 * ( x * z + ww * y ), 2.0 * ( y * z - ww * x ), 1.0 - 2.0 * ( x * x + y * y ) ), 0.0 ), vec4( t, 1.0 ) );
}
#endif`;
const DQS_BASE=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
	mat4 dqsMat = dqsBlend( boneMatX, boneMatY, boneMatZ, boneMatW, skinWeight );
	{ // where the bones a point hangs between have turned very far from each other (an arm lifted overhead), this way of blending swells the joint into a ball. There the plain blend is used instead, which keeps a shoulder slim.
		mat4 lbsMat = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW;
		float agree = 0.0; for ( int c = 0; c < 3; c ++ ) { float ref = skinWeight.x * length( boneMatX[ c ].xyz ) + skinWeight.y * length( boneMatY[ c ].xyz ) + skinWeight.z * length( boneMatZ[ c ].xyz ) + skinWeight.w * length( boneMatW[ c ].xyz ); agree += length( lbsMat[ c ].xyz ) / max( ref, 1e-6 ); }
		float k = smoothstep( 0.9, 0.72, agree / 3.0 ); dqsMat = dqsMat * ( 1.0 - k ) + lbsMat * k; }
#endif`;
const DQS_NORMAL=`#ifdef USE_SKINNING
	mat4 skinMatrix = bindMatrixInverse * dqsMat * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`;
const DQS_VERT=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	transformed = ( bindMatrixInverse * ( dqsMat * skinVertex ) ).xyz;
#endif`;
const FACE_PARS=NF=>`
uniform vec4 faceC[ ${NF} ]; uniform vec3 faceR[ ${NF} ]; uniform vec3 faceD[ ${NF} ]; uniform vec4 faceBox; uniform vec4 faceLip; uniform vec3 faceJawC; uniform vec3 faceJawR; uniform vec3 faceJawD; uniform vec4 faceMouth; uniform vec2 faceLipH; uniform float faceTilt; varying float vFaceT;`;
const FACE_VERT=NF=>`
	vFaceT = 0.0;
	{ vec3 fq = position - faceBox.xyz;
	if ( dot( fq, fq ) < faceBox.w * faceBox.w ) {
		float fdx = position.x - faceLip.x;
		float fb = mix( faceLip.w, faceLip.w * 14.0, smoothstep( 0.85, 1.6, abs( fdx ) / faceMouth.x ) );
		float fl = faceLip.y + faceTilt * fdx + faceLip.z * fdx * fdx;
		float below = 1.0 - smoothstep( fl - fb, fl + fb, position.y ); vFaceT = below;
		for ( int k = 0; k < ${NF}; k ++ ) { vec3 q = ( position - faceC[ k ].xyz ) / faceR[ k ]; float r2 = dot( q, q ); if ( r2 < 1.0 ) { float w = 1.0 - r2; w *= w; if ( faceC[ k ].w > 0.5 ) w *= 1.0 - below; else if ( faceC[ k ].w < -0.5 ) w *= below; transformed += faceD[ k ] * w; } }
		vec3 jq = ( position - faceJawC ) / faceJawR; float jr = dot( jq, jq );
		if ( jr < 1.0 ) transformed += faceJawD * below * smoothstep( 1.0, 0.3, jr );
	} }
`;
const FACE_FRAG=NF=>`
#if defined( USE_MAP ) || defined( USE_COLOR )
  if ( faceShade.x > 0.0 ) {      // muscle shading: where a pad of skin is being pushed, the skin bunches and folds round its edge. A soft dark crease on the rim and a faint lift in the middle make the movement readable even in flat light
    float cr = 0.0, lf = 0.0;
    for ( int k = 0; k < ${NF}; k ++ ) { vec3 q = ( vRest - faceC[ k ].xyz ) / faceR[ k ]; float r2 = dot( q, q );
      if ( r2 < 1.0 ) { float m = min( 1.5, length( faceD[ k ] ) / ( 0.12 * length( faceR[ k ] ) ) ); cr += m * smoothstep( 0.2, 0.62, r2 ) * ( 1.0 - smoothstep( 0.62, 1.0, r2 ) ); lf += m * ( 1.0 - smoothstep( 0.0, 0.35, r2 ) ); } }
    diffuseColor.rgb *= clamp( 1.0 - faceShade.x * 0.32 * min( cr, 1.2 ) + faceShade.x * 0.05 * min( lf, 1.0 ), 0.55, 1.08 ); }
  if ( faceMouth.y > 0.004 ) { float mx = ( vRest.x - faceLip.x ) / faceMouth.x;
    if ( abs( mx ) < 1.0 && vRest.z > faceMouth.w && abs( vRest.y - faceLip.y - faceTilt * ( vRest.x - faceLip.x ) ) < 1.5 * faceMouth.x ) {
      float ov = sqrt( 1.0 - mx * mx ), hf = 0.5 * ov * min( 1.0, 0.35 + faceMouth.y * 2.0 );
      float a = smoothstep( hf, hf - 0.07, abs( vFaceT - 0.5 ) ) * smoothstep( 0.004, 0.05, faceMouth.y );
      if ( a > 0.5 ) discard;                                   // the teeth, tongue and the inside of the mouth are real geometry behind this opening
      diffuseColor.rgb *= 1.0 - 0.6 * smoothstep( 0.0, 0.5, a ); } }
  { float lx = ( vRest.x - faceLip.x ) / ( faceMouth.x * 1.06 );      // lips: deeper colour, a darker seam, and a wet shine (lower roughness) that follows the light
    if ( abs( lx ) < 1.0 && vRest.z > faceMouth.w ) { float sh = sqrt( 1.0 - lx * lx ), dy = vRest.y - faceLip.y - faceTilt * ( vRest.x - faceLip.x ), up = faceLipH.x * sh * ( 0.86 + 0.14 * cos( lx * 6.2832 ) ), lo = faceLipH.y * sh;
      float m = dy > 0.0 ? 1.0 - smoothstep( up * 0.55, up, dy ) : 1.0 - smoothstep( lo * 0.6, lo, - dy ); m *= smoothstep( faceLip.w * 0.85, faceLip.w * 1.35, abs( dy ) ) + step( faceLip.w, faceLipH.x * 0.2 ); lipM = min( 1.0, m ) * smoothstep( 1.0, 0.85, abs( lx ) );      /* teeth showing between the lips keep their own colour */
      diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.04, 0.9, 0.9 ), 0.2 * lipM );
      diffuseColor.rgb *= 1.0 - 0.1 * lipM * ( 1.0 - smoothstep( 0.0, faceLipH.x * 0.3, abs( dy ) ) );
      diffuseColor.rgb *= 1.0 + 0.03 * lipM * smoothstep( 0.2, 0.55, - dy / max( lo, 1e-5 ) ) * ( 1.0 - smoothstep( 0.55, 0.9, - dy / max( lo, 1e-5 ) ) );
      if ( faceLip.w > faceLipH.x * 0.2 ) {      // teeth the scan shows between its lips: scans bake them flat grey with smeared streaks. They are cleaned into enamel:
        // bright where the scan is light, the gaps between teeth and the gum line kept dark, a little shade toward the corners of the mouth and a wet shine
        float tm = ( 1.0 - smoothstep( faceLip.w * 0.75, faceLip.w * 1.02, abs( dy ) ) ) * smoothstep( 0.92, 0.7, abs( lx ) );
        float lu = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ), mu = smoothstep( 0.1, 0.42, lu );
        vec3 en = mix( vec3( 0.16, 0.08, 0.08 ), vec3( 0.93, 0.9, 0.84 ), mu ) * ( 1.0 - 0.35 * smoothstep( 0.35, 0.9, abs( lx ) ) ) * ( 1.0 - 0.25 * smoothstep( 0.55, 1.0, abs( dy ) / max( faceLip.w, 1e-5 ) ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, en, faceTeethK * tm ); lipM = max( lipM, 0.62 * faceTeethK * tm ); } } }
#endif`;
const EYE_FRAG=`#ifdef USE_MAP
  vec2 euv = vMapUv, lidShift = vec2( 0.0 ), lidShift2 = vec2( 0.0 ); float lidA2 = 0.0, lidRound = 0.0, lidSm = 0.0, lashP = 0.0, lidA = 0.0, lashA = 0.0, irisW = 0.0, lidSh = 0.0, lidH = 0.0, lidBd = 0.0, eyeReg = 0.0, eyeB = 0.0, eyeDy = 0.0; vec2 lidUV = eyeLidUV[0], eyeQ = vec2( 9.0 ), lidQ = vec2( 0.0 ); vec3 lsQ = vec3( 9.0, 0.0, 1.0 );
  vec2 fixUV = eyeLidUV[0]; if ( eyeTint.a > 1.5 && eyeOpt.w > 0.5 ) for (int k = 0; k < 2; k++) { vec3 d = vRest - eyeC[k]; if ( abs( d.z ) < eyeR.z ) { vec2 q = vec2( d.x / ( 1.75 * eyeR.x ), ( d.y + 0.25 * eyeR.y ) / ( 1.95 * eyeR.y ) ); float r2 = dot( q, q ); if ( r2 < 1.0 ) { eyeReg = max( eyeReg, smoothstep( 1.0, 0.3, r2 ) ); fixUV = eyeLidUV[k]; } } }      // a damaged eye is cleaned over a wider patch than the eye itself, from just under the brow to the top of the cheek
  for (int k = 0; k < 2; k++) { vec3 d = vRest - eyeC[k]; if (abs(d.z) < eyeR.z) { vec2 q = d.xy / eyeR.xy; float r2 = dot(q, q); if (r2 < 1.0) {
    float w = (1.0 - r2); w *= w; lidUV = eyeLidUV[k]; lidQ = q; lsQ = vec3( ( vRest.xy - eyeIrisC[k].xy ) / vec2( clamp( 1.3 * eyeIrisC[k].z, 0.7 * eyeIris, eyeIris ), eyeIrisC[k].z ), eyeC[k].x > 0.5 * ( eyeC[0].x + eyeC[1].x ) ? 1.0 : -1.0 ); float bl = k == 0 ? eyeLid.x : eyeLid.y, sq = k == 0 ? eyeLid.z : eyeLid.w; vec2 gz = k == 0 ? eyeGaze.xy : eyeGaze.zw;
    #ifdef EYE_GAZE
    vec2 dpx = dFdx(vRest.xy), dpy = dFdy(vRest.xy); float det = dpx.x * dpy.y - dpx.y * dpy.x;
    if (eyeTint.a < 0.5 && abs(det) > 1e-14) { vec2 sh = gz * eyeR.xy * w * smoothstep( 1.7, 0.7, abs( vRest.y - eyeIrisC[k].y ) / eyeIrisC[k].z );      // only the strip between the lids slides; lashes and lids stay put
     float a = (sh.x * dpy.y - sh.y * dpy.x) / det, b = (dpx.x * sh.y - dpx.y * sh.x) / det; euv -= a * dFdx(vMapUv) + b * dFdy(vMapUv); }
    #endif
    { vec2 qi = ( vRest.xy - eyeIrisC[k].xy - gz * eyeR.xy * w * smoothstep( 1.7, 0.7, abs( vRest.y - eyeIrisC[k].y ) / eyeIrisC[k].z ) ) / vec2( eyeIris, eyeIrisC[k].z ); irisW = max( irisW, smoothstep( 1.0, 0.6, dot( qi, qi ) ) ); }
    { float dyn = ( vRest.y - eyeIrisC[k].y ) / eyeIrisC[k].z, bnd = smoothstep( 1.12, 0.8, abs( dyn ) ) * smoothstep( 1.0, 0.8, r2 ); if ( bnd > eyeB ) { eyeB = bnd; eyeDy = dyn; eyeQ = ( vRest.xy - eyeIrisC[k].xy - gz * eyeR.xy ) / clamp( 1.3 * eyeIrisC[k].z, 0.7 * eyeIris, eyeIris ); } }
    float arc = pow( max( 0.0, 1.0 - q.x * q.x ), 0.6 ), lidU = 0.6 * arc, lidL = -0.86 * arc;      // the open eye is a lens: both lid lines meet at the corners      // the lid's edge is an arc pinned at both corners of the eye: full travel in the middle, none at the corners
    sq = min( sq, 1.0 - 0.6 * bl );      // a squint on top of a blink must not drive the lower lid up through the upper one
    float lowUp = 0.24 * arc, edge = mix( lidU, lidL + lowUp, min( 1.0, bl * 1.05 ) ), cov = smoothstep(edge - 0.07, edge + 0.03, q.y) * smoothstep(1.0, 0.8, r2) * step(0.001, bl);
    if ( cov > 0.0 ) { vec2 dpx2 = dFdx(vRest.xy), dpy2 = dFdy(vRest.xy); float det2 = dpx2.x * dpy2.y - dpx2.y * dpy2.x;      // the lid that comes down is the scan's own upper lid: its skin, crease and lashes slide over the eye
      if ( abs(det2) > 1e-14 ) { float s0 = lidU + 0.0, band = max( 0.25, 1.05 - s0 ), top = edge + band;      // the lid moves as a piece: its lashes, its margin and its crease keep their size and travel down with the edge. Only the plain skin above, towards the brow, stretches to follow
        float src = q.y < top ? s0 + ( q.y - edge ) : mix( s0 + band, 1.1, clamp( ( q.y - top ) / max( 1.22 - top, 1e-3 ), 0.0, 1.0 ) ); src = min( src, 1.08 + 0.1 * smoothstep( 0.0, 0.3, 1.08 - q.y ) * 0.0 ); src = max( src, q.y );      // never reach past the eye's own patch of the texture, and never pull skin upward
        vec2 sh2 = vec2( 0.0, - ( src - q.y ) * eyeR.y ) * min( 1.0, cov * 1.5 );
        float a2 = (sh2.x * dpy2.y - sh2.y * dpx2.y) / det2, b2 = (dpx2.x * sh2.y - dpx2.y * sh2.x) / det2; lidShift = a2 * dFdx(vMapUv) + b2 * dFdy(vMapUv); } }
    float e2 = min( lidL + ( min( 1.0, bl * 1.05 ) * ( lowUp + 0.16 * arc + 0.08 ) + 0.5 * sq * arc ), edge + 0.14 ), cov2 = smoothstep(e2 + 0.06, e2 - 0.03, q.y) * smoothstep(1.0, 0.8, r2) * step(0.001, max( sq, bl ) );
    if ( cov2 > 0.0 ) { vec2 dpx3 = dFdx(vRest.xy), dpy3 = dFdy(vRest.xy); float det3 = dpx3.x * dpy3.y - dpx3.y * dpy3.x;      // the lower lid comes up to meet it the same way, with its own lashes
      if ( abs(det3) > 1e-14 ) { float t0 = lidL + 0.08, band = 0.35, bot = e2 - band, src = q.y > bot ? t0 - ( e2 - q.y ) : mix( t0 - band, -1.22, clamp( ( bot - q.y ) / max( bot + 1.22, 1e-3 ), 0.0, 1.0 ) );
        vec2 sh3 = vec2( 0.0, - ( src - q.y ) * eyeR.y ) * min( 1.0, cov2 * 1.5 ); float a3 = (sh3.x * dpy3.y - sh3.y * dpx3.y) / det3, b3 = (dpx3.x * sh3.y - dpx3.y * sh3.x) / det3; lidShift2 = a3 * dFdx(vMapUv) + b3 * dFdy(vMapUv); } }
    lidA2 = max( lidA2, cov2 );
    lidRound = max( lidRound, cov * ( 0.5 + 0.5 * arc ) * smoothstep( edge + 0.9, edge, q.y ) );      // the lid lies over a ball: it catches light on its crown and falls into shade towards the lash line and the corners      // the lower lid comes up in a squint
    lidSh = max( lidSh, smoothstep( edge - 0.55, edge - 0.05, q.y ) * smoothstep( 1.0, 0.8, r2 ) * min( 1.0, bl * 4.0 ) );
    { float hx = clamp( 1.0 - q.x * q.x, 0.0, 1.0 ) * smoothstep( 1.0, 0.55, r2 );      // the lid has thickness: a step up from the eyeball at its edge, a rounded crown, and a fall back into the socket
      lidH = max( lidH, eyeR.y * hx * max( min( 1.0, bl * 3.0 ) * smoothstep( edge - 0.05, edge + 0.14, q.y ) * smoothstep( edge + 1.15, edge + 0.3, q.y ), 0.6 * min( 1.0, max( sq, bl ) * 3.0 ) * ( 1.0 - 0.9 * smoothstep( 0.3, 0.75, bl ) ) * smoothstep( e2 + 0.05, e2 - 0.14, q.y ) * smoothstep( e2 - 0.9, e2 - 0.25, q.y ) ) ); }
    lidA = max(lidA, cov); lashA = max(lashA, cov * (1.0 - smoothstep(edge, edge + 0.14, q.y)) * arc);
    lidBd = max( lidBd, cov * smoothstep( 0.07, 0.2, q.y - edge ) * smoothstep( 0.15, 0.6, bl ) * smoothstep( 1.0, 0.5, r2 ) );      // the body of a closed lid is plain skin: the socket shadow and crease line that came down with it read as an eye showing through
    lidSm = max( lidSm, cov * ( 1.0 - smoothstep( 0.45, 0.95, q.y - edge ) ) );
    { // lashes. A scan has them only as a smudge of paint, which cannot survive being moved. As the lid comes down a dark lash line is drawn along
      // its edge and fine separate lashes fan out below it, longest in the middle and at full closure
      float od = eyeC[k].x > 0.5 * ( eyeC[0].x + eyeC[1].x ) ? 1.0 : -1.0;      // which way is the outer corner for this eye
      float qo = q.x * od;
      float dl = edge - q.y;
      float L = arc * ( 0.42 + 0.2 * smoothstep( -0.5, 0.7, qo ) ) * smoothstep( 0.12, 0.9, bl );      // real lashes are short, and longest towards the outer corner
      float rim = smoothstep( 1.0, 0.85, r2 ) * step( 0.001, bl );
      lashP = max( lashP, ( 1.0 - smoothstep( 0.012, 0.04, abs( dl ) ) ) * min( 1.0, arc * 1.6 ) * rim * smoothstep( 0.05, 0.4, bl ) );
      if ( L > 0.0 && dl > 0.0 && dl < L ) {
        float fade = smoothstep( 1.25, 0.9, r2 ) * min( 1.0, arc * 1.8 );
        lashP = max( lashP, 0.42 * ( 1.0 - smoothstep( 0.0, 0.5 * L, dl ) ) * fade );      // at the root they overlap into a soft dark fringe
        float lsw = qo + 0.3;
        float sweep = dl * 2.2 * lsw + 3.2 * dl * dl * sign( lsw );      // they fan away from the middle and curl
        for ( int j = 0; j < 3; j++ ) {      // three overlapping rows of different density, so no two lashes are evenly spaced
          float fj = float( j );
          float fq = 12.0 + 6.0 * fj;
          float lu = ( qo - sweep * 0.22 ) * fq + 3.7 * fj;
          float aa = max( fwidth( lu ), 1e-4 );
          float lix = floor( lu );
          float h1 = fract( sin( ( lix + 31.0 * fj ) * 12.9898 ) * 43758.5453 );
          float h2 = fract( sin( ( lix + 31.0 * fj ) * 78.233 ) * 24634.6345 );
          float lLen = L * ( 0.5 + 0.5 * h1 ) * ( 1.0 - 0.18 * fj );
          float lt = dl / lLen;
          if ( lt < 1.0 ) {
            float lf = fract( lu ) - 0.5 - 0.28 * ( h2 - 0.5 ) - ( h1 - 0.5 ) * 1.1 * lt;      // each has its own place in its cell and its own lean
            float lw = 0.06 + 0.2 * ( 1.0 - lt );      // and thins to a point
            float lln = 1.0 - smoothstep( max( lw - aa, 0.0 ), lw + aa, abs( lf ) );
            lashP = max( lashP, lln * ( 1.0 - lt * lt * lt ) * ( 0.6 + 0.4 * h2 ) * fade ); } } } } } } }
  vec4 sampledDiffuseColor = texture2D( map, euv );
  if ( faceFix.w > 0.5 ) {      // a soft, low-resolution face: blotches are evened out where the paint is skin, what edges there are (brows, lips, nostrils) are kept and sharpened, and a fine grain stands in for pores
    vec3 fc = 0.5 * ( eyeC[0] + eyeC[1] ); float fs = abs( eyeC[0].x - eyeC[1].x ); vec3 fd = vRest - fc; vec2 qf = vec2( fd.x / ( 1.4 * fs ), ( fd.y + 0.6 * fs ) / ( 2.0 * fs ) ); float fm = smoothstep( 1.0, 0.75, dot( qf, qf ) ) * step( -1.3 * fs, fd.z );
    if ( fm > 0.0 ) { vec3 c0 = sampledDiffuseColor.rgb, cb = texture2D( map, euv, 1.0 + 2.5 * faceFix.x ).rgb, cs = texture2D( map, euv, 1.5 ).rgb, sk0 = texture2D( map, eyeLidUV[0] ).rgb;
      float isSk = 1.0 - smoothstep( 0.22, 0.42, length( cb - sk0 ) ), keep = smoothstep( 0.05, 0.15, length( c0 - cb ) );
      vec3 c1 = mix( c0, cb, fm * isSk * faceFix.x * ( 1.0 - keep ) ); c1 += fm * faceFix.y * 0.9 * ( c0 - cs ) * ( 0.3 + 0.7 * keep );
      float pn = fract( sin( dot( floor( vRest.xy * 9000.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5; c1 *= 1.0 + 0.06 * faceFix.y * isSk * fm * pn;
      sampledDiffuseColor.rgb = clamp( c1, 0.0, 1.0 );
      if ( faceFix.z > 0.0 ) {      // clean face: patches much darker than the skin, or hair-coloured, are painted over with skin that keeps the face's broad light and shade. Eyes, brows, nostrils and mouth are left alone
        vec3 c2 = sampledDiffuseColor.rgb; vec3 Lw = vec3( 0.3, 0.59, 0.11 ); float ls = max( dot( sk0, Lw ), 1e-3 ), lc = dot( c2, Lw ), lb = dot( texture2D( map, euv, 5.0 ).rgb, Lw );
        vec2 ef = vec2( fd.x, fd.y ) / fs;
        float feat = max( max( ( 1.0 - smoothstep( 1.05, 1.3, abs( ef.x ) ) ) * ( 1.0 - smoothstep( 0.75, 1.0, abs( ef.y - 0.3 ) ) ), ( 1.0 - smoothstep( 0.35, 0.55, abs( ef.x ) ) ) * ( 1.0 - smoothstep( 0.25, 0.45, abs( ef.y + 0.95 ) ) ) ),
                          ( 1.0 - smoothstep( 0.75, 0.95, abs( ef.x ) ) ) * ( 1.0 - smoothstep( 0.35, 0.55, abs( ef.y + 1.6 ) ) ) );
        vec3 hc = c2 / max( lc, 1e-3 ), hs = sk0 / ls; float lipish = smoothstep( 0.08, 0.2, ( c2.r - c2.g ) - ( sk0.r - sk0.g ) );
        float blot = max( smoothstep( 0.3, 0.55, 1.0 - lc / ls ), smoothstep( 0.18, 0.35, length( hc - hs ) ) * smoothstep( 0.1, 0.3, 1.0 - lc / ls ) ) * ( 1.0 - feat ) * ( 1.0 - lipish ) * fm;
        sampledDiffuseColor.rgb = mix( c2, sk0 * clamp( lb / ls, 0.75, 1.1 ), faceFix.z * blot ); } } }
  if ( eyeB > 0.0 && eyeTint.a < 0.5 && lidA < 0.99 ) {      // the scan's own eyes, made to stand out: deeper darks, and a wet highlight
    vec3 c0 = sampledDiffuseColor.rgb; float ir = length( eyeQ ), k = eyeB * ( 1.0 - lidA );
    float irisM = smoothstep( 0.3, 0.45, ir ) * ( 1.0 - smoothstep( 0.82, 1.0, ir ) );
    c0 = mix( c0, c0 * c0 * ( 3.0 - 2.0 * c0 ) * 0.92, eyePop.y * k * ( 1.0 - 0.75 * irisM ) );      // pupil and limbal ring deepen; the iris itself does not go muddy
    { float lu = dot( c0, vec3( 0.3, 0.59, 0.11 ) ); vec3 sat = max( mix( vec3( lu ), c0, 1.7 ), 0.0 ) * ( 1.0 + 0.45 * ( 1.0 - smoothstep( 0.06, 0.32, lu ) ) );
      c0 = mix( c0, sat, irisM * k * 0.85 ); }      // scans bake the iris flat and shadowed by the lid: its own colour is lifted back out so the eye reads alive
    c0 += eyePop.x * k * ( 0.55 * ( 1.0 - smoothstep( 0.05, 0.16, length( eyeQ - vec2( -0.3, 0.2 ) ) ) ) + 0.2 * ( 1.0 - smoothstep( 0.03, 0.09, length( eyeQ - vec2( 0.28, -0.22 ) ) ) ) ) * ( 1.0 - smoothstep( 0.9, 1.1, ir ) );
    sampledDiffuseColor.rgb = c0; }
  if ( eyeTint.a > 1.5 && eyeReg > 0.0 ) { vec3 sk = texture2D( map, fixUV ).rgb; float gn = fract( sin( dot( floor( vRest.xy * 9000.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); float inn = smoothstep( 1.45, 0.9, length( eyeQ ) ); vec3 dc = sampledDiffuseColor.rgb - sk; float off = smoothstep( 0.07, 0.2, length( dc ) + 0.6 * abs( ( dc.r - dc.b ) ) ); eyeReg *= max( inn, off ); sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, sk * ( 0.92 + 0.04 * gn ), 0.95 * eyeReg ); }      // a damaged eye: whatever smear or hollow the scan has there is first painted over with the skin beside it
  if ( eyeB > 0.0 && eyeTint.a > 0.5 ) {      // the eyeball is drawn fresh between the lids: white, iris with a dark rim, pupil, a catchlight
    vec3 c0 = sampledDiffuseColor.rgb; float lum = dot( c0, vec3( 0.3, 0.59, 0.11 ) ), sat = max( c0.r, max( c0.g, c0.b ) ) - min( c0.r, min( c0.g, c0.b ) );
    float ir = length( eyeQ ), ang = atan( eyeQ.y, eyeQ.x );
    vec3 eye = eyeScl * ( 0.7 + 0.3 * ( 1.0 - abs( eyeDy ) ) );
    float fib = 0.93 + 0.07 * sin( ang * 23.0 + 2.5 * sin( ang * 5.0 ) ) * smoothstep( 0.45, 0.75, ir ) + 0.04 * sin( ang * 61.0 + ir * 9.0 );      // soft fibres, not spokes
    vec3 tint = mix( vec3( dot( eyeTint.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), eyeTint.rgb, 1.35 );      // a touch more colour than the scan's washed-out pixels
    vec3 iris = tint * 0.7 * fib * mix( 1.12, 0.8, smoothstep( 0.45, 1.0, ir ) ); iris = mix( iris, tint * vec3( 1.25, 1.1, 0.9 ), 0.22 * ( 1.0 - smoothstep( 0.5, 0.68, ir ) ) );      // slightly warmer round the pupil
    iris *= 1.0 + 0.55 * eyePop.y * ( fib - 0.93 ) / 0.07 * smoothstep( 0.5, 0.7, ir ) * 0.5;      // radial fibres read more strongly as depth goes up
    iris = mix( iris, tint * vec3( 1.4, 1.18, 0.8 ), ( 0.18 + 0.4 * eyePop.y ) * smoothstep( 0.4, 0.5, ir ) * ( 1.0 - smoothstep( 0.5, 0.64, ir ) ) );      // the collarette: a bright ring round the pupil, which is what makes an eye look alive
    iris *= 1.0 - ( 0.72 + 0.22 * eyePop.y ) * smoothstep( 0.72, 1.0, ir );      // dark limbal ring, firmer with depth
    vec3 white = eye * mix( vec3( 0.9, 0.87, 0.86 ), vec3( 0.66, 0.6, 0.6 ), smoothstep( 1.1, 2.2, ir ) );      // the white is never pure white, and it dims towards the corners
    eye = mix( white, iris, 1.0 - smoothstep( 0.9, 1.06, ir ) ); eye = mix( eye, vec3( 0.01 ), 1.0 - smoothstep( 0.4, 0.5, ir ) );      // a pupil of ordinary indoor size
    eye *= 1.0 - 0.7 * smoothstep( -0.25, 0.95, eyeDy );      // the upper lid and lashes shade the top of the eye
    eye *= 1.0 - 0.25 * smoothstep( 0.55, 1.0, - eyeDy );
    eye += vec3( 0.3 + 0.75 * eyePop.x ) * ( 1.0 - smoothstep( 0.04, 0.11, length( eyeQ - vec2( -0.3, 0.12 ) ) ) ) * ( 1.0 - smoothstep( 0.9, 1.05, ir ) );      // the main catchlight, brighter with shine
    eye += vec3( 0.12 + 0.4 * eyePop.x ) * ( 1.0 - smoothstep( 0.02, 0.06, length( eyeQ - vec2( 0.3, -0.25 ) ) ) ) * ( 1.0 - smoothstep( 0.9, 1.05, ir ) );      // and a small second one low on the other side, as a window and a lamp would make
    float lidCut = smoothstep( 0.86, 0.52, eyeDy ) * smoothstep( -1.1, -0.82, eyeDy );      // the lids cover the top fifth of the iris and touch its lower edge: an iris with white all round it is a stare
    float inI = ( 1.0 - smoothstep( 0.98, 1.08, ir ) ) * lidCut;
    eye += eyePop.x * 0.3 * ( 1.0 - smoothstep( 0.05, 0.15, length( eyeQ - vec2( -0.3, 0.2 ) ) ) ) * ( 1.0 - smoothstep( 0.9, 1.05, ir ) ); eye = mix( eye, eye * eye * ( 3.0 - 2.0 * eye ), eyePop.y );
    if ( eyeTint.a > 1.5 ) { float ar = abs( eyeDy ) / max( 0.08, 1.0 - pow( min( 1.0, abs( eyeQ.x ) / 2.3 ), 2.0 ) ); float alm = smoothstep( 1.0, 0.82, ar ) * ( 1.0 - smoothstep( 2.1, 2.3, abs( eyeQ.x ) ) );      // repair: the whole eye is drawn, as an almond, shaded at its rim and darkest under the upper lid
      eye *= mix( 0.45, 1.0, smoothstep( 1.0, 0.5, ar ) ); vec3 lash = vec3( 0.07, 0.05, 0.045 ); float top = smoothstep( 0.78, 1.0, ar ) * smoothstep( 1.25, 1.0, ar ) * step( 0.0, eyeDy ) * ( 1.0 - smoothstep( 2.2, 2.5, abs( eyeQ.x ) ) );
      sampledDiffuseColor.rgb = mix( c0, eye, ( 1.0 - lidA ) * alm ); sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, lash, 0.75 * top * ( 1.0 - lidA ) ); }
    else { vec3 skL = texture2D( map, lidUV ).rgb; float lSk = max( dot( skL, vec3( 0.3, 0.59, 0.11 ) ), 0.02 ), sSk = max( skL.r, max( skL.g, skL.b ) ) - min( skL.r, min( skL.g, skL.b ) );
      float eyeOpen = clamp( max( 1.0 - smoothstep( 0.5 * lSk, 0.8 * lSk, lum ), smoothstep( 0.25 * sSk, 0.6 * sSk, sSk - sat ) * smoothstep( 0.6 * lSk, 0.85 * lSk, lum ) ), 0.0, 1.0 );      // what in the photograph is eye and not lid: darker than the skin beside it (iris, pupil), or paler and less colourful (the white). A new iris shows only there, so the lids stay in front of it
    sampledDiffuseColor.rgb = mix( c0, eye, eyeOpen * ( 1.0 - lidA ) * eyeB * max( inI, lidCut * ( 1.0 - smoothstep( 0.2, 0.33, lum ) ) * ( 1.0 - smoothstep( 1.5, 2.2, ir ) ) * smoothstep( 1.0, 0.55, abs( eyeDy ) ) ) ); } }
  sampledDiffuseColor.rgb *= 1.0 - 0.3 * lidSh - 0.32 * lidSh * lidSh * lidSh * lidSh;      // and it throws a tight shadow on the eyeball just under its edge
  if (lidA2 > 0.0) sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, texture2D( map, vMapUv - lidShift2 ).rgb, lidA2 );
  if (lidA > 0.0) { vec3 own = texture2D( map, vMapUv - lidShift ).rgb; vec3 flat_ = texture2D( map, lidUV ).rgb; own = mix( own, flat_ * ( 0.97 + 0.06 * dot( own, vec3( 0.333 ) ) / max( dot( flat_, vec3( 0.333 ) ), 0.05 ) ), 0.0 * lidSm ); own = mix( own, flat_ * clamp( 0.9 + 0.1 * dot( own, vec3( 0.333 ) ) / max( dot( flat_, vec3( 0.333 ) ), 0.05 ), 0.88, 1.05 ), 0.6 * lidBd );      /* the lid's own skin is smooth: the smeared lash paint that came down with it is evened out */
    sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, own * ( 1.0 + 0.06 * lidRound - 0.1 * lidA * ( 1.0 - lidRound ) ), lidA ); }
  if ( eyeTint.a > 1.5 && eyeOpt.y > 0.0 && lsQ.x < 8.0 ) {      // a redrawn eye gets its own lashes while open: two rows fanning up and outward from the upper lid, a short sparse row under the lower one
    float qo2 = lsQ.x * lsQ.z, xa = min( 1.0, abs( lsQ.x ) / 2.3 ), yb = max( 0.08, 1.0 - xa * xa ), sd = smoothstep( 2.35, 1.9, abs( lsQ.x ) ), lo = 0.0;
    for ( int u = 0; u < 2; u++ ) { float up = u == 0 ? 1.0 : -1.0, h = up * lsQ.y - yb, Lo = eyeOpt.x * ( u == 0 ? 0.62 : 0.24 ) * ( 0.65 + 0.35 * smoothstep( -1.5, 1.8, qo2 ) ) * sd;
      if ( h > 0.0 && h < Lo ) { float sw = h * 1.1 * ( qo2 * 0.45 + 0.35 );
        for ( int j = 0; j < 2; j++ ) { float fj = float( j ), fq = ( u == 0 ? 5.5 : 3.4 ) + 2.2 * fj, lu = ( qo2 - sw ) * fq + 3.7 * fj + 11.0 * float( u ), aa = max( fwidth( lu ), 1e-4 ), lix = floor( lu );
          float h1 = fract( sin( ( lix + 31.0 * fj ) * 12.9898 ) * 43758.5453 ), h2 = fract( sin( ( lix + 31.0 * fj ) * 78.233 ) * 24634.6345 ), lLen = Lo * ( 0.55 + 0.45 * h1 ), lt = h / lLen;
          if ( lt < 1.0 ) { float lf = fract( lu ) - 0.5 - 0.28 * ( h2 - 0.5 ) - ( h1 - 0.5 ) * 0.9 * lt, lw = eyeOpt.y * ( 0.05 + 0.17 * ( 1.0 - lt ) ), lln = 1.0 - smoothstep( max( lw - aa, 0.0 ), lw + aa, abs( lf ) );
            lo = max( lo, lln * ( 1.0 - lt * lt * lt ) * ( 0.65 + 0.35 * h2 ) * ( u == 0 ? 1.0 : 0.55 ) ); } } } }
    lashP = max( lashP, lo * sd * ( 1.0 - lidA ) ); }
  if (lashP > 0.0) sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, vec3( 0.045, 0.03, 0.028 ), min( 1.0, lashP ) * 0.95 );
  diffuseColor *= sampledDiffuseColor;
#endif`;
const EU_DECL=` uniform vec3 eyeC[2]; uniform vec3 eyeR; uniform vec2 eyeLidUV[2]; uniform vec4 eyeLid; uniform vec4 eyeGaze; uniform vec4 eyeTint; uniform float eyeIris; uniform vec3 eyeIrisC[2]; uniform vec3 eyeScl; uniform vec2 eyePop; uniform mat3 eyeBasis; uniform vec4 eyeOpt; uniform vec4 faceFix;`;
const FU_DECL=NF=>` uniform vec4 faceLip; uniform vec4 faceMouth; uniform vec2 faceLipH; uniform float faceTilt; uniform float faceTeethK; varying float vFaceT; float lipM = 0.0;`+' uniform vec4 faceC[ '+NF+' ]; uniform vec3 faceR[ '+NF+' ]; uniform vec3 faceD[ '+NF+' ];'+` uniform vec2 faceShade;`;
const EYE_NRM=`#include <normal_fragment_maps>
  #ifdef USE_MAP
  if ( eyeTint.a > 1.5 && eyeReg > 0.0 ) { vec3 ff = normalize( ( viewMatrix * vec4( eyeBasis * normalize( vec3( 0.5 * lidQ.x, 0.4 * lidQ.y, 1.0 ) ), 0.0 ) ).xyz ); ff = normalize( mix( nonPerturbedNormal, ff, 0.35 ) ); normal = normalize( mix( normal, ff, 0.9 * eyeReg ) ); }      // and lit as a smooth, gently rounded surface: the smear or hollow is in the scan's relief as well as its paint
  { vec3 lf = normalize( ( viewMatrix * vec4( eyeBasis * normalize( vec3( 0.62 * lidQ.x, 0.55 * ( lidQ.y + 0.1 ), 1.0 ) ), 0.0 ) ).xyz );      // the scan has the open eye sculpted into the mesh: its lid fold and the bulge of the eyeball. Lit as they are, they show through a closed lid, so the lid gets a smooth rounded surface of its own
    normal = normalize( mix( normal, lf, 0.9 * lidA * smoothstep( 1.0, 0.55, dot( lidQ, lidQ ) ) * smoothstep( 0.1, 0.55, max( eyeLid.x, eyeLid.y ) ) ) ); }
  { float lh = 0.11 * lidH; vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ); vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx ); float fd = dot( sx, r1 );      // the lid is lit as a raised surface in front of the eye, not as paint on it
    if ( abs( fd ) > 1e-16 ) { vec3 gr = sign( fd ) * ( dFdx( lh ) * r1 + dFdy( lh ) * r2 ); float gl = length( gr ), gm = 0.9 * abs( fd ); if ( gl > gm ) gr *= gm / gl; normal = normalize( abs( fd ) * normal - gr ); } }
  #endif`;
const EYE_MET=`#include <metalnessmap_fragment>
  #ifdef USE_MAP
  metalnessFactor *= 1.0 - 0.95 * max( max( lidA, lidA2 ), step( 1.5, eyeTint.a ) * eyeReg );
  #endif`;
const EYE_RGH=`#include <roughnessmap_fragment>
  #ifdef USE_MAP
  roughnessFactor = mix( roughnessFactor, 0.62, 0.9 * max( max( lidA, lidA2 ), step( 1.5, eyeTint.a ) * eyeReg ) );      // the roughness and metalness maps also have the open eye baked in
  roughnessFactor = mix( roughnessFactor, 0.05, 0.9 * eyePop.x * eyeB * ( 1.0 - lidA ) * ( 1.0 - lidA2 ) );      // the eyeball between the lids is wet, the lids are skin
  #endif`;
// ---------------- runtime ----------------
const NF_MAIN=14;
// Without a cut-open mouth, parted lips are a dark band along the lip line, measured in rest position for every pixel, so coarse triangles cannot make it jagged
function closedMouth(f){const A='float a = smoothstep( hf, hf - 0.07, abs( vFaceT - 0.5 ) ) * smoothstep( 0.004, 0.05, faceMouth.y );';if(!f.includes(A))return f;
  return f.replace(A,'float ldy = vRest.y - faceLip.y - faceTilt * ( vRest.x - faceLip.x ), hh = ov * ( 0.0006 + 0.0065 * faceMouth.y ); float a = smoothstep( hh, hh * 0.3, abs( ldy + 0.0008 ) ) * smoothstep( 0.004, 0.05, faceMouth.y );').replace('if ( a > 0.5 ) discard;','').replace('diffuseColor.rgb *= 1.0 - 0.6 * smoothstep( 0.0, 0.5, a );','diffuseColor.rgb *= 1.0 - 0.85 * a;');}
// Per character instance: its own copies of the face and eye controls, filled from the exported rig.
export function vrMake(THREE,D,lowEnd){
  if(!D||!D.faceU)return null;const NF=NF_MAIN+(lowEnd?30:100),V2=a=>new THREE.Vector2().fromArray(a||[0,0]),V3=a=>new THREE.Vector3().fromArray(a||[0,0,0]),V4=a=>new THREE.Vector4().fromArray(a||[0,0,0,0]),F=D.faceU,E=D.eyeU;
  const pad=(arr,mk,n)=>{const o=[];for(let i=0;i<n;i++)o.push(mk(arr&&arr[i]?arr[i]:null));return o;};
  const FU={faceC:{value:pad(F.faceC,a=>a?V4(a):new THREE.Vector4(0,-99,0,0),NF)},faceR:{value:pad(F.faceR,a=>a?V3(a):new THREE.Vector3(1,1,1),NF)},faceD:{value:pad(null,()=>new THREE.Vector3(),NF)},
    faceShade:{value:V2(F.faceShade)},faceBox:{value:V4(F.faceBox)},faceTeethK:{value:F.faceTeethK||0},faceLip:{value:V4(F.faceLip)},faceJawC:{value:V3(F.faceJawC)},faceJawR:{value:V3(F.faceJawR)},faceJawD:{value:new THREE.Vector3()},
    faceLipH:{value:V2(F.faceLipH)},faceTilt:{value:F.faceTilt||0},faceMouth:{value:V4(F.faceMouth)}};
  let EU=null;if(E&&!D.realEyes&&!(D.eyeFlags&&D.eyeFlags.leave)){EU={eyeC:{value:[V3(E.eyeC[0]),V3(E.eyeC[1])]},eyeR:{value:V3(E.eyeR)},eyeLidUV:{value:[V2(E.eyeLidUV[0]),V2(E.eyeLidUV[1])]},eyeBasis:{value:new THREE.Matrix3().fromArray(E.eyeBasis||[1,0,0,0,1,0,0,0,1])},
    eyeLid:{value:new THREE.Vector4()},eyeGaze:{value:new THREE.Vector4()},eyeTint:{value:V4(E.eyeTint)},eyeIris:{value:E.eyeIris},eyeIrisC:{value:[V3(E.eyeIrisC[0]),V3(E.eyeIrisC[1])]},eyeScl:{value:V3(E.eyeScl)},eyePop:{value:V2(E.eyePop)},eyeOpt:{value:V4(E.eyeOpt)},faceFix:{value:V4(E.faceFix)}};}
  const fl=D.eyeFlags||{};
  return {hfix:D.hfix||0,NF,FU,EU,fine:(D.fine||[]).filter(f=>f.k<NF),H:D.faceRig.H,conf:D.faceRig.conf??1,off:!!D.off,smileCal:D.smileCal,restExpr:D.restExpr,teethRest:D.teethRest,teethLock:D.teethLock,fl,mrNames:D.mouthRig,MR:null,st:{next:1+Math.random()*4,t0:-9,gx:0,gy:0,sx:0,sy:0,ease:{}},gain:D.gain||1};}

// The material gets the viewer's face, eye and dual-quaternion skinning code. One compiled program per pad count is shared by every character.
export function vrPatch(mat,R,dqs){
  mat.onBeforeCompile=shader=>{const NF=R.NF,hasMap=shader.fragmentShader.includes('#include <map_fragment>')&&!!mat.map,EU=hasMap?R.EU:null,FU=R.FU;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;'+FACE_PARS(NF)).replace('#include <begin_vertex>','#include <begin_vertex>\nvRest = position;'+FACE_VERT(NF));
    Object.assign(shader.uniforms,FU);if(EU)Object.assign(shader.uniforms,EU);
    if(hasMap){shader.fragmentShader=(EU?'#define EYE_GAZE\n':'')+shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;'+(EU?EU_DECL:'')+FU_DECL(NF)).replace('#include <map_fragment>',EU?EYE_FRAG:'#include <map_fragment>').replace('#include <color_fragment>','#include <color_fragment>'+(R.hole?FACE_FRAG(NF):closedMouth(FACE_FRAG(NF))));
      if(EU)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',EYE_NRM).replace('#include <metalnessmap_fragment>',EYE_MET).replace('#include <roughnessmap_fragment>',EYE_RGH);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n\troughnessFactor = mix( roughnessFactor, 0.27, 0.85 * lipM );');}
    if(dqs)shader.vertexShader=shader.vertexShader.replace('#include <skinning_pars_vertex>',DQS_PARS).replace('#include <skinbase_vertex>',DQS_BASE).replace('#include <skinnormal_vertex>',DQS_NORMAL).replace('#include <skinning_vertex>',DQS_VERT);};
  mat.customProgramCacheKey=()=>'vrig'+(R.hole?'h':'')+R.NF+(R.EU?'e':'')+(dqs?'q':'');mat.needsUpdate=true;}

// What the face is doing, as ARKit-style weights: lip sync from the voice, a mood from the line's direction, blinks and glances like the viewer's.
const MOODS={neutral:{},smile:{mouthsmileleft:.55,mouthsmileright:.55,cheeksquintleft:.35,cheeksquintright:.35},amused:{mouthsmileleft:.32,mouthsmileright:.22,cheeksquintleft:.2,cheeksquintright:.12},
  angry:{browdownleft:.8,browdownright:.8,nosesneerleft:.35,nosesneerright:.35,mouthpressleft:.4,mouthpressright:.4,eyesquintleft:.25,eyesquintright:.25},sad:{browinnerup:.7,mouthfrownleft:.5,mouthfrownright:.5,eyeblinkleft:.15,eyeblinkright:.15},
  tired:{eyeblinkleft:.3,eyeblinkright:.3,browinnerup:.15,mouthfrownleft:.15,mouthfrownright:.15},surprise:{browinnerup:.8,browouterupleft:.8,browouterupright:.8,eyewideleft:.5,eyewideright:.5},
  worried:{browinnerup:.6,mouthstretchleft:.2,mouthstretchright:.2},smug:{mouthsmileleft:.45,mouthsmileright:.08,browdownright:.2}};
export function vrMoodOf(dir){const d=(dir||'').toLowerCase();return /angry|furious|snap|shout|yell|rage|irritat/.test(d)?'angry':/sad|quiet|regret|sorry|grief|soft,|soft /.test(d)?'sad':/tired|flat|bored|deadpan|monoton|weary|dry/.test(d)?'tired':/laugh|grin|amused|enjoy|warm|smile|happy|cheer|fond/.test(d)?'amused':/surpris|shock|stunned/.test(d)?'surprise':/nerv|worr|anxious|scared|afraid/.test(d)?'worried':/smug|sly|threat|smooth/.test(d)?'smug':'neutral';}
export function vrLife(R,now,dt,o){const st=R.st,v={},fk=r=>1-Math.exp(-dt*r);
  const tg=Object.assign({},MOODS[o.mood||'neutral']||{});
  // speech: the voice's loudness opens the jaw; its rise and fall alternates rounded and wide mouth shapes so it never just flaps
  if(o.talk>0){const a=Math.min(1,o.talk),ph=now*7.3+(st.seed||(st.seed=Math.random()*9));tg.jawopen=Math.max(tg.jawopen||0,.06+.62*a);tg.mouthfunnel=(tg.mouthfunnel||0)+.1*a*(.5+.5*Math.sin(ph*.7));tg.mouthpucker=(tg.mouthpucker||0)+.06*a*Math.max(0,Math.sin(ph*.45+1));tg.mouthlowerdownleft=(tg.mouthlowerdownleft||0)+.4*a;tg.mouthlowerdownright=(tg.mouthlowerdownright||0)+.4*a;
    tg.mouthstretchleft=(tg.mouthstretchleft||0)+.18*a*Math.max(0,Math.sin(ph*.9+2));tg.mouthstretchright=(tg.mouthstretchright||0)+.18*a*Math.max(0,Math.sin(ph*.9+2.2));tg.mouthupperupleft=(tg.mouthupperupleft||0)+.2*a;tg.mouthupperupright=(tg.mouthupperupright||0)+.2*a;tg.browinnerup=(tg.browinnerup||0)+.12*a*Math.max(0,Math.sin(ph*.23));}
  for(const k of new Set([...Object.keys(tg),...Object.keys(st.ease)])){const r=k==='jawopen'||k.startsWith('mouth')?(o.talk>0?28:9):3.2,e=st.ease[k]=(st.ease[k]||0)+((tg[k]||0)-(st.ease[k]||0))*fk(r);if(e>1e-3)v[k]=e;else delete st.ease[k];}
  // blinks: every few seconds, sometimes twice, now and then only half; the lid drops fast and lifts slower; the two lids are never quite together
  if(now>st.next){st.t0=now;st.next=now+(Math.random()<.15?.32:2.2+Math.random()*4);const r=Math.random();st.bAmp=r<.12?.55+.2*Math.random():1;st.bHold=r>.93?.12+.2*Math.random():.025;st.bLag=(Math.random()-.5)*.012;}
  const sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x),blinkAt=t=>t<0?0:t<.075?sm(t/.075):t<.075+st.bHold?1:1-sm((t-.075-st.bHold)/.21),tb=now-st.t0;
  v.eyeblinkleft=Math.max(v.eyeblinkleft||0,(st.bAmp||1)*blinkAt(tb));v.eyeblinkright=Math.max(v.eyeblinkright||0,(st.bAmp||1)*blinkAt(tb-(st.bLag||0)));
  // the eyes hold on whoever they're looking at, with tiny movements, and jump between points now and then
  if(o.look){const big=Math.hypot(o.look[0]-st.gx,o.look[1]-st.gy)>.22;st.gx=o.look[0];st.gy=o.look[1];if(big&&now-st.t0>.5&&Math.random()<.55){st.t0=now;st.next=Math.max(st.next,now+1.5);}}
  else if(now>(st.gNext||0)){st.gNext=now+.7+Math.random()*2.2;const far=Math.random()<.35;st.gx=(Math.random()-.5)*(far?.7:.2);st.gy=(Math.random()-.5)*(far?.3:.1);}
  if(now>(st.mNext||0)){st.mNext=now+.25+Math.random()*.6;st.mx=(Math.random()-.5)*.035;st.my=(Math.random()-.5)*.025;}
  st.sx+=(st.gx+(st.mx||0)-st.sx)*fk(48);st.sy+=(st.gy+(st.my||0)-st.sy)*fk(48);return v;}

// The viewer's mapping from those weights to the face pads, jaw, mouth opening, mouth parts and eyes (its updateFace, without the editor's controls).
const JAW_MAX=.8,_m4=[];
export function vrApply(R,v,head){const g=k=>{const x=v[k]||0;return x<0?0:x>1?1:x;},FU=R.FU,EU=R.EU,st=R.st;
  { const RE=R.restExpr;if(RE){const ks=1-.8*RE.smile,ko=1-.75*RE.open;for(const k of ['mouthsmileleft','mouthsmileright','cheeksquintleft','cheeksquintright','mouthdimpleleft','mouthdimpleright'])if(v[k])v[k]*=ks;for(const k of ['jawopen','mouthupperupleft','mouthupperupright','mouthlowerdownleft','mouthlowerdownright'])if(v[k])v[k]*=ko;} }
  if(R.teethRest||R.teethLock){for(const k of ['mouthsmileleft','mouthsmileright'])if(v[k])v[k]*=.45;for(const k of ['mouthstretchleft','mouthstretchright','jawopen','mouthupperupleft','mouthupperupright','mouthlowerdownleft','mouthlowerdownright'])if(v[k])v[k]*=.3;}
  if(EU&&!R.fl.leave){const cl=(x,m)=>Math.max(-m,Math.min(m,x));
    EU.eyeLid.value.set(Math.min(1,g('eyeblinkleft')+.3*g('eyelookdownleft')-.1*g('eyewideleft')),Math.min(1,g('eyeblinkright')+.3*g('eyelookdownright')-.1*g('eyewideright')),.45*g('eyesquintleft')+.2*g('cheeksquintleft'),.45*g('eyesquintright')+.2*g('cheeksquintright'));
    EU.eyeGaze.value.set(.34*(g('eyelookoutleft')-g('eyelookinleft'))+.6*st.sx,.2*(g('eyelookupleft')-g('eyelookdownleft'))+.5*st.sy,.34*(g('eyelookinright')-g('eyelookoutright'))+.6*st.sx,.2*(g('eyelookupright')-g('eyelookdownright'))+.5*st.sy);
    if(R.fl.still)EU.eyeGaze.value.set(0,0,0,0);else if(!R.fl.sure&&!R.fl.fix)EU.eyeGaze.value.multiplyScalar(.4);
    if(head){const me=head.matrixWorld.elements,o=EU.eyeBasis.value.elements;for(let c=0;c<3;c++){const x=me[c*4],y=me[c*4+1],z=me[c*4+2],l=Math.hypot(x,y,z)||1;o[c*3]=x/l;o[c*3+1]=y/l;o[c*3+2]=z/l;}}}
  if(FU){const D=FU.faceD.value,H=R.H,add=(i,x,y,z)=>{const d=D[i];if(!d)return;d.x+=x*H;d.y+=y*H;d.z+=z*H;};for(const d of D)d.set(0,0,0);
    const puck=g('mouthpucker'),fun=g('mouthfunnel'),ml=g('mouthleft')-g('mouthright'),puff=g('cheekpuff'),biu=g('browinnerup'),jo=JAW_MAX*g('jawopen'),close=Math.min(g('mouthclose'),jo);
    for(const [sg,sd,o] of [[1,'left',0],[-1,'right',1]]){const bd=g('browdown'+sd),sn=g('nosesneer'+sd),sm=g('mouthsmile'+sd),fr=g('mouthfrown'+sd),dm=g('mouthdimple'+sd),sr=g('mouthstretch'+sd),cs=g('cheeksquint'+sd),wide=g('eyewide'+sd);
      add(o,-sg*.0012*bd,.0055*biu-.0034*bd-.001*sn+.0012*wide,0);add(2+o,0,.0055*g('browouterup'+sd)-.0022*bd+.001*wide,0);
      const SC=R.smileCal,kx=SC?SC.wx[o]:1,ky=SC?SC.ly[o]:1;
      add(4+o,sg*.004*puff,.004*cs+.0032*sm*(SC?SC.cheek:1),.006*puff+.002*sm);
      add(6+o,sg*(.0052*sm*kx+.001*fr+.004*dm+.006*sr-.007*puck-.005*fun)+.005*ml,.0062*sm*ky-.006*fr-.002*sr-.0045*jo,-.002*sm-.003*dm+.004*puck+.003*fun);
      add(10+o,0,.004*sn,0);add(12+o,0,.0011*g('eyesquint'+sd)+.001*cs,0);}
    const up=(g('mouthupperupleft')+g('mouthupperupright'))/2,dn=(g('mouthlowerdownleft')+g('mouthlowerdownright'))/2,pr=(g('mouthpressleft')+g('mouthpressright'))/2,ru=g('mouthrollupper'),rl=g('mouthrolllower');
    add(8,.005*ml,.0045*up+.0012*(g('mouthsmileleft')+g('mouthsmileright'))+.002*g('mouthshrugupper')+.002*fun-.001*pr-.0015*ru,.004*puck+.004*fun-.002*ru-.001*pr);
    add(9,.005*ml,-.005*dn+.003*g('mouthshruglower')-.003*fun+.001*pr+.0015*rl+.019*close,.004*puck+.004*fun-.002*rl-.001*pr);
    const FP=R.fine;if(FP&&FP.length){const S=sg=>sg>0?'left':'right',shl=g('mouthshruglower'),shu=g('mouthshrugupper'),bou=(g('browouterupleft')+g('browouterupright'))/2,bdA=(g('browdownleft')+g('browdownright'))/2,snA=(g('nosesneerleft')+g('nosesneerright'))/2,frA=(g('mouthfrownleft')+g('mouthfrownright'))/2,smA=(g('mouthsmileleft')+g('mouthsmileright'))/2;
      for(const f of FP){const t=f.t,sg=f.type==='lipU'||f.type==='lipL'||f.type==='above'||f.type==='below'||f.type==='chin'?(t>=0?1:-1):(f.sg||0),sd=S(sg||1),at=Math.abs(t);
        const sm=sg?g('mouthsmile'+sd):smA,fr=sg?g('mouthfrown'+sd):frA,sn=sg?g('nosesneer'+sd):snA,upS=g('mouthupperup'+sd),dnS=g('mouthlowerdown'+sd),sr=g('mouthstretch'+sd),dm=g('mouthdimple'+sd),cs=g('cheeksquint'+sd),bd=g('browdown'+sd);
        const c=Math.pow(at,1.5),pk=Math.exp(-(((at-.5)/.3)**2)),k=f.k;
        switch(f.type){
          case 'lipU':add(k,sg*(.0018*sm*c+.003*sr*at)-t*.003*puck+.003*ml,.0016*sm*c-.002*fr*c+.0035*upS*pk+.002*fun*(1-at)-.001*ru-.0008*pr+.001*shu,.001*upS*pk+.004*puck*(1-.5*at)+.003*fun*(1-at)-.002*ru*(1-.5*at)-.0008*pr);break;
          case 'lipL':add(k,sg*(.0022*sm*c+.003*sr*at)-t*.003*puck+.003*ml,.0012*sm*c-.002*fr*c-.004*dnS*Math.exp(-(((at-.45)/.35)**2))-.002*fun*(1-at)+.001*rl+.0008*pr+.0015*shl*(1-at),.004*puck*(1-.5*at)+.003*fun*(1-at)-.002*rl+.0015*shl);break;
          case 'above':add(k,.002*ml,.002*upS*(1-.5*at)+.0015*sn*(1-at)+.001*shu,.0015*puck);break;
          case 'below':add(k,.002*ml,-.002*dnS+.002*shl,.0012*puck+.002*shl);break;
          case 'fold':add(k,sg*.0018*sm*(1-.3*t),.0022*sm*(.5+.5*t)+.002*sn*(1-t)-.001*fr*t,.0012*sm);break;
          case 'cheek':add(k,sg*.004*puff*(.5+.5*t),.0025*sm*(1-.4*t)+.002*cs,.0015*sm+.003*puff*(1-.3*t));break;
          case 'chin':add(k,0,.002*shl-.001*frA,.002*shl);break;
          case 'brow':add(k,-sg*.0012*bd*(1-t),.0025*biu*Math.pow(1-t,1.2)+.0025*g('browouterup'+sd)*t-.0022*bd*(1-.6*t)+.001*g('eyewide'+sd),0);break;
          case 'lid':add(k,0,.0012*cs+.001*g('eyesquint'+sd)*(1-Math.abs(t-.5)),0);break;
          case 'jaw':add(k,sg*(.002*puff+.001*sm*(1-t)),0,0);break;
          case 'nose':if(t===0)add(k,sg*(.0008*sn+.0008*sm),.003*sn,0);else if(t===1)add(k,0,.001*(upS+g('mouthupperup'+S(-1)))/2-.0008*puck,0);else add(k,0,.001*snA-.0008*bdA,0);break;
          case 'forehead':add(k,0,.001*biu*(1-.5*at)+.0008*bou*at-.001*bdA,0);break;
          case 'corner':{const SC=R.smileCal,kx=SC?SC.wx[sg>0?0:1]:1,ky=SC?SC.ly[sg>0?0:1]:1;add(k,sg*(.003*sm*(1-.3*t)*kx+.002*dm+.003*sr-.003*puck)+.003*ml,.0035*sm*ky-.0035*fr,-.0015*dm+.002*puck*(1-t));break;}}}
      for(const f of FP)D[f.k].multiplyScalar(.45);}
    FU.faceJawD.value.set((g('jawleft')-g('jawright'))*.006*H,-.021*jo*H,(.005*g('jawforward')-.005*jo)*H);
    FU.faceMouth.value.y=Math.max(0,jo-.95*close+.25*dn+.15*fun+.2*up)*(R.teethLock?.12:1);FU.faceMouth.value.z=g('tongueout');
    const gain=R.gain;if(gain!==1){for(const d of D)d.multiplyScalar(gain);FU.faceJawD.value.multiplyScalar(Math.min(gain,1.5));FU.faceMouth.value.y*=Math.min(gain,1.4);}FU.faceShade.value.set(Math.max(0,Math.min(1.5,gain-1)),0);
    const cf=R.conf;if(cf<1){for(const d of D)d.multiplyScalar(cf);FU.faceJawD.value.multiplyScalar(cf);FU.faceMouth.value.y*=cf;FU.faceMouth.value.z*=cf;}
    /* these scanned heads are too coarse for a cut-open mouth: big triangles make a jagged hole. The jaw and lips still move; the mouth stays closed skin and the parts inside stay hidden */
    if(!R.hole){FU.faceMouth.value.y=Math.min(FU.faceMouth.value.y,0.35);FU.faceMouth.value.z=0;if(R.MR&&R.MR.root)R.MR.root.visible=false;return;}
    const MR=R.MR;if(MR&&MR.jaw){const jd=FU.faceJawD.value,to=g('tongueout')*cf;MR.jaw.position.copy(jd);if(MR.tongue){MR.tongue.position.copy(MR.tongueBase).add({x:0,y:(.0085*to+.001*jo)*H,z:(.02*to+.002*jo)*H});MR.tongue.scale.z=(.015+.006*to)*H;}
      if(MR.cav){MR.cav.position.copy(MR.cavBase).addScaledVector(jd,.5);MR.cav.scale.y=.009*H+.45*Math.abs(jd.y);}if(MR.root)MR.root.visible=FU.faceMouth.value.y>.04||to>.05;if(MR.jaw.children[0])MR.jaw.children[0].visible=jo>.34;if(MR.root&&MR.root.children[1])MR.root.children[1].visible=jo>.16;}}}
