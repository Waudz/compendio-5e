import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,use:{...base.use,actionTimeout:15000},testMatch:'**/fluxo-comercial-mobile.spec.ts',workers:1,webServer:process.env.E2E_PREVIEW==='1'?undefined:base.webServer,projects:[
 {name:'desktop',use:{viewport:{width:1440,height:900}}},
 {name:'mobile-375',use:{viewport:{width:375,height:812},isMobile:true,hasTouch:true}},
 {name:'mobile-390',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},
]});
