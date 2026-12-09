// A green fallback test is not an artwork release approval.
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const dir=path.resolve(__dirname,"../assets/characters"),ids=["jugyo","seito","gakkyu","ningen","team","anzen"];
const manifest=JSON.parse(fs.readFileSync(path.join(dir,"manifest.json"),"utf8"));
assert.equal(manifest.version,1);
if(manifest.enabled!==true){
 if(process.argv.includes("--require-art"))throw Error("Character art is not enabled. Register all six WebP files and the reviewed manifest before publishing illustrations.");
 console.log("Character art disabled; fallback only. This is NOT an artwork release pass.");process.exit(0);
}
assert.ok(Array.isArray(manifest.forms)&&manifest.forms.length===6,"six forms required");
assert.deepEqual(manifest.forms.map(f=>f.id).sort(),[...ids].sort());
for(const id of ids){
 const f=manifest.forms.find(x=>x.id===id);
 assert.equal(f.file,id+".webp");assert.equal(f.width,384);assert.equal(f.height,384);
 const bytes=fs.readFileSync(path.join(dir,f.file));
 assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");
 assert.ok(bytes.length>0&&bytes.length<=150000,"asset size limit");
 assert.equal(bytes.length,f.bytes);assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),f.sha256);
}
console.log("Six character assets match the reviewed manifest hashes.");
