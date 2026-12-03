// Replace the existing vest's photo textures/UV registration only. Meshes are
// patched in place, never imported/re-exported through a modelling application.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const [source,front,back,destination]=process.argv.slice(2);
if(!source||!front||!back||!destination) throw new Error('Usage: node scripts/remap-forge-vest-textures.mjs SOURCE_GLB REFINED_FRONT REFINED_BACK OUTPUT_GLB');
if(path.resolve(source)===path.resolve(destination)) throw new Error('Use a separate output file, then review before replacing the source.');
const original=await fs.readFile(source);
if(original.readUInt32LE(0)!==0x46546c67||original.readUInt32LE(4)!==2) throw new Error('Expected a glTF 2 binary.');
const jsonLength=original.readUInt32LE(12);
const doc=JSON.parse(original.toString('utf8',20,20+jsonLength));
if(doc.images?.[0]?.name!=='reference-front'||doc.images?.[2]?.name!=='reference-back') throw new Error('Use the original vest GLB; this registration must only be applied once.');
const originalDoc=structuredClone(doc);
const bin=Buffer.from(original.subarray(28+jsonLength));
const originalBin=Buffer.from(bin);
const hash=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
const align=length=>(length+3)&~3;
const interpolate=(value,points)=>{
    for(let i=0;i<points.length-1;i++){
        const [a,va]=points[i],[b,vb]=points[i+1];
        if(value<=b)return va+(vb-va)*(value-a)/(b-a);
    }
    const [a,va]=points.at(-2),[b,vb]=points.at(-1);return vb+(vb-va)*(value-b)/(b-a);
};
async function texture(file){
    const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    if(info.width!==1792||info.height!==2390)throw new Error('Registration requires the supplied 1792 × 2390 refined images.');
    const rows=[];
    for(let y=0;y<info.height;y++){
        const xs=[];
        for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>180)xs.push(x);
        rows.push(xs);
    }
    const first=rows.findIndex(row=>row.length),last=rows.findLastIndex(row=>row.length);
    function safePoint(x,y){
        y=Math.max(first,Math.min(last,Math.round(y)));
        while(!rows[y].length)y++;
        const xs=rows[y];x=Math.max(xs[0]+3,Math.min(xs.at(-1)-3,x));
        if(data[(y*info.width+Math.round(x))*4+3]<=180){
            let low=0,high=xs.length;
            while(low<high){const mid=(low+high)>>1;if(xs[mid]<x)low=mid+1;else high=mid;}
            const a=xs[Math.max(0,low-1)],b=xs[Math.min(xs.length-1,low)];x=Math.abs(a-x)<Math.abs(b-x)?a:b;
        }
        return [x/info.width,y/info.height];
    }
    return {png:await sharp(file).png().toBuffer(),safePoint};
}
const textures=[await texture(front),await texture(back)];
const registrations=[
    {centre:903.5,width:1.77,y:[[428,617],[449,670],[547,850],[668,1048],[1076,1751]]},
    {centre:931,width:1.55,y:[[343,452],[400,540],[500,710],[1167,1751]]}
];
const updated=new Set();
for(const mesh of doc.meshes){
    for(const primitive of mesh.primitives){
        if(![0,2].includes(primitive.material))continue;
        const index=primitive.attributes.TEXCOORD_0;if(updated.has(index))continue;
        const accessor=doc.accessors[index],view=doc.bufferViews[accessor.bufferView];
        if(accessor.componentType!==5126||accessor.type!=='VEC2')throw new Error('Unexpected UV accessor.');
        const kind=primitive.material===0?0:1,registration=registrations[kind];
        const offset=(view.byteOffset||0)+(accessor.byteOffset||0),stride=view.byteStride||8;
        const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
        for(let i=0;i<accessor.count;i++){
            const at=offset+i*stride;
            const u=originalBin.readFloatLE(at),v=originalBin.readFloatLE(at+4);
            const point=textures[kind].safePoint(registration.centre+(u*1024-512)*registration.width,interpolate(v*1536,registration.y));
            for(let axis=0;axis<2;axis++){
                bin.writeFloatLE(point[axis],at+axis*4);min[axis]=Math.min(min[axis],point[axis]);max[axis]=Math.max(max[axis],point[axis]);
            }
        }
        if(accessor.min)accessor.min=min;if(accessor.max)accessor.max=max;
        updated.add(index);
    }
}
const chunks=[bin];let length=bin.length;
for(const [kind,imageIndex] of [[0,0],[1,2]]){
    const padding=align(length)-length;if(padding){chunks.push(Buffer.alloc(padding));length+=padding;}
    const image=textures[kind].png;
    doc.images[imageIndex]={...doc.images[imageIndex],name:kind===0?'Refined Indigo Blue front':'Refined Indigo Blue back',mimeType:'image/png',bufferView:doc.bufferViews.length};
    doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:image.length});
    chunks.push(image);length+=image.length;
}
doc.buffers[0].byteLength=length;
const joined=Buffer.concat(chunks);
const json=Buffer.from(JSON.stringify(doc));const jsonPadded=Buffer.alloc(align(json.length),0x20);json.copy(jsonPadded);
const binary=Buffer.alloc(align(joined.length));joined.copy(binary);
const result=Buffer.alloc(12+8+jsonPadded.length+8+binary.length);
result.writeUInt32LE(0x46546c67,0);result.writeUInt32LE(2,4);result.writeUInt32LE(result.length,8);
result.writeUInt32LE(jsonPadded.length,12);result.writeUInt32LE(0x4e4f534a,16);jsonPadded.copy(result,20);
const binHeader=20+jsonPadded.length;result.writeUInt32LE(binary.length,binHeader);result.writeUInt32LE(0x004e4942,binHeader+4);binary.copy(result,binHeader+8);

// Verify every non-UV accessor byte-for-byte, including positions, normals and
// triangle indices. Preserve all original nodes, transforms and materials.
const protectedAccessors=new Set();
for(const mesh of originalDoc.meshes)for(const p of mesh.primitives){
    for(const [name,id] of Object.entries(p.attributes))if(name!=='TEXCOORD_0'||!updated.has(id))protectedAccessors.add(id);
    if(p.indices!==undefined)protectedAccessors.add(p.indices);
}
for(const index of protectedAccessors){
    const accessor=originalDoc.accessors[index],view=originalDoc.bufferViews[accessor.bufferView];
    const start=view.byteOffset||0,end=start+view.byteLength;
    if(!originalBin.subarray(start,end).equals(bin.subarray(start,end)))throw new Error(`Protected geometry accessor ${index} changed.`);
}
for(const key of ['nodes','scenes','meshes','materials'])if(JSON.stringify(doc[key])!==JSON.stringify(originalDoc[key]))throw new Error(`${key} changed.`);
await fs.mkdir(path.dirname(destination),{recursive:true});await fs.writeFile(destination,result);
await fs.writeFile(destination+'.audit.json',JSON.stringify({sourceSha256:hash(original),outputSha256:hash(result),meshCount:doc.meshes.length,
    protectedAccessors:protectedAccessors.size,geometryIdentical:true,nodesTransformsMaterialsIdentical:true,uvAccessorsUpdated:updated.size,
    imagesReplaced:[doc.images[0].name,doc.images[2].name],scope:'Existing vest: texture and UV registration only'},null,2));
console.log(`Texture-only GLB saved: ${destination}. ${doc.meshes.length} meshes and all geometry/normal/index bytes preserved.`);
