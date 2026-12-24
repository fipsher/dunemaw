import * as T from 'three'

// Surface detail is sampled in bind space. It stays attached to the skin
// during articulation, including when a creature reverses direction.
export function skinMaterial(cutaway: boolean) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.08 })
  m.customProgramCacheKey = () => (cutaway ? 'quarry skin' : 'studio skin')
  m.onBeforeCompile = (shader) => {
    const vary = 'varying vec3 nucleusRay; varying vec3 rest; varying float polish;\n'
    shader.vertexShader =
      vary +
      'attribute float finish;\n' +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `
   #include <begin_vertex>
   rest=position;
   nucleusRay=vec3(0.);
   if(finish>2.){
     mat4 skin=bindMatrixInverse*(boneMatX*skinWeight.x+boneMatY*skinWeight.y)*bindMatrix;
     nucleusRay=inverse(mat3(modelViewMatrix*skin))*vec3(0.,0.,1.);
   }
   polish=finish;
   `,
        )
        .replace(
          '#include <project_vertex>',
          `
   #include <project_vertex>
   // Preserve the actual depth ordering in a narrow slice in front of the
   // interaction plane and behind the rig, even for the 640 m borer.
   ${cutaway ? 'gl_Position.z=(projectionMatrix*vec4(mvPosition.xy,-226.+4.*tanh((mvPosition.z+200.)*.012),1.)).z;' : ''}
   `,
        )
    shader.fragmentShader =
      vary +
      `
   float h3(vec3 p){
     p=fract(p*vec3(.1031,.11369,.13787));
     p+=dot(p,p.yzx+19.19);
     return fract((p.x+p.y)*p.z);
   }
   float grain(vec3 p){
     vec3 k=floor(p),f=fract(p); f=f*f*(3.-2.*f);
     vec2 u=vec2(0.,1.);
     return mix(mix(mix(h3(k),h3(k+u.yxx),f.x),mix(h3(k+u.xyx),h3(k+u.yyx),f.x),f.y),
                mix(mix(h3(k+u.xxy),h3(k+u.yxy),f.x),mix(h3(k+u.xyy),h3(k+u.yyy),f.x),f.y),f.z);
   }
   ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   float hard=clamp(polish,0.,1.);
   float hot=max(0.,-polish);
   float footprint=length(fwidth(rest));
   float patchy=grain(rest*.44);
   vec3 tex=rest*mix(vec3(1.3,4.,3.),vec3(2.),hard);
   float fine=(grain(tex)-.5)*(1.-smoothstep(.15,1.35,footprint));
   float fur=1.-smoothstep(.06,.17,abs(polish));
   float fibers=grain(vec3(rest.x*.22,(rest.y-.45*rest.x+patchy*.54)*1.62,rest.z*.46));
   float strata=grain(rest*.19+patchy*.44);
   float veins=abs(strata-.5+.13*(patchy-.5)+.08*fine);
   float rock=step(1.1,polish)*(1.-step(2.,polish));
   float lava=rock*(1.-smoothstep(.011,.048+footprint*.012,veins));
   float wear=fur*(fibers-.5)*1.23+(patchy-.5)*.85+fine*.91+rock*(smoothstep(.02,.09,veins)-.67);
   totalEmissiveRadiance+=vec3(2.7,.49,.015)*pow(lava,3.)+vec3(.69,.045,.002)*lava;

   diffuseColor.rgb*=max(.35,1.+wear*(1.-hot));
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.78-hard*.52+wear*.28,.23,.95);
   `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
   #include <metalnessmap_fragment>
   metalnessFactor=hard*.39;
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
   #include <normal_fragment_maps>
   vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
   vec3 a=cross(dy,normal),b=cross(normal,dx);
   float det=dot(dx,a);
   vec3 bump=(a*dFdx(wear)+b*dFdy(wear))*sign(det);
   normal=normalize(normal+bump*(.46-.31*fur)*footprint/max(abs(det),.0000001));
   vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
   normal=normalize(mix(normal,facet,(.24*hard+.21*rock)*max(0.,dot(normal,facet))));
   float rim=pow(1.-clamp(normal.z,0.,1.),3.);
   float polishBand=pow(max(0.,dot(normal,normalize(vec3(.18,.56,.81)))),14.);
   totalEmissiveRadiance+=(.018+.42*hard)*(rim*.7+polishBand*.75)*mix(vec3(.66,.79,1.),diffuseColor.rgb, .36);
   diffuseColor.rgb*=1.08;
   ${
     cutaway
       ? `
   // Cool edge light separates fur and shell from the dark mine floor.
   float edgeLight=pow(1.-clamp(normal.z,0.,1.),2.)*smoothstep(-.2,.72,normal.y-.42*normal.x);
   totalEmissiveRadiance+=vec3(.18,.28,.39)*edgeLight*(1.-.55*hard);
   diffuseColor.rgb*=.78+.22*smoothstep(0.,14.,rest.y);
   `
       : ''
   }

   totalEmissiveRadiance+=diffuseColor.rgb*hot*1.72;
   if(polish>2.){
     // Ray through the animated ellipsoid in normalized membrane space.
     vec3 shell=(rest-vec3(0.,47.,0.))/vec3(40.,43.,37.);
     vec3 ray=normalize(nucleusRay/vec3(40.,43.,37.));
     vec3 offset=shell-vec3(.09,-.08,.04);
     float dist=length(cross(offset,ray));
     float core=1.-smoothstep(.34,.42,dist);
     totalEmissiveRadiance+=vec3(.03,.81,.94)*rim+vec3(1.,.62,.02)*core*(1.5-dist*2.)+vec3(.06,.77,.85)*exp(-25.*abs(dist-.46));
   }
   `,
        )
  }
  return m
}
