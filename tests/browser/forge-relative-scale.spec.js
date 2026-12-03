import {test,expect} from '@playwright/test';

test('Grouped vest preserves its collar and body hem framing relative to the jacket',async({page},info)=>{
    test.setTimeout(60000);
    await page.goto('/?preview=collections');
    const measurements=await page.evaluate(async()=>{
        const THREE=await import('/js/vendor/three/three.module.js');
        const {mountCollectionsScene}=await import('/js/rooms/collections-scene.js');
        const {products}=await (await fetch('/data/collections.json')).json();
        const host=document.createElement('div');
        host.style.cssText='position:fixed;inset:0;z-index:99999;background:#000';document.body.append(host);
        const viewer=await new Promise(resolve=>{
            const instance=mountCollectionsScene(host,products,{onLoaded(){},onReady(){resolve(instance);}});
        });
        await new Promise(resolve=>setTimeout(resolve,500));viewer.stop();
        const jacket=viewer.items.find(item=>item.product.id==='preview-piece-01');
        const vest=viewer.items.find(item=>item.product.id==='forge-denim-vest');
        let body;
        jacket.orientation.traverse(node=>{if(node.name.includes('curved')&&node.name.includes('body')&&node.name.includes('neckline'))body=node;});
        if(!body)throw new Error('Jacket body mesh missing');
        const sample=()=>{
            viewer.scene.updateMatrixWorld(true);
            const jacketBox=new THREE.Box3().setFromObject(jacket.orientation);
            const bodyBox=new THREE.Box3().setFromObject(body);
            const vestBox=new THREE.Box3().setFromObject(vest.orientation);
            return {collarGap:(vestBox.max.y-vest.group.position.y)-(jacketBox.max.y-jacket.group.position.y),hemGap:(vestBox.min.y-vest.group.position.y)-(bodyBox.min.y-jacket.group.position.y),
                sleeveBelowBody:bodyBox.min.y-jacketBox.min.y,depthGap:vest.group.position.z-jacket.group.position.z,
                heightFraction:Math.abs(new THREE.Vector3(0,jacketBox.max.y,jacket.group.position.z).project(viewer.camera).y-new THREE.Vector3(0,jacketBox.min.y,jacket.group.position.z).project(viewer.camera).y)/2};
        };
        const snapshots=[sample()];
        for(const hovered of [1,0,null]){
            viewer.hovered=hovered;viewer.elapsed+=3;
            const now=performance.now();viewer.last=now-50;viewer.tick(now);viewer.stop();snapshots.push(sample());
        }
        viewer.detach();return snapshots;
    });
    for(const point of measurements){
        expect(Math.abs(point.collarGap)).toBeLessThan(.001);
        expect(Math.abs(point.hemGap)).toBeLessThan(.001);
        expect(point.sleeveBelowBody).toBeGreaterThan(.1);
        expect(Math.abs(point.depthGap)).toBeLessThan(.001);
        if(info.project.name==='desktop') {expect(point.heightFraction).toBeGreaterThan(.15);expect(point.heightFraction).toBeLessThan(.45);}
    }
});
