import React from 'react';
import {createRoot} from 'react-dom/client';
import '/src/app/globals.css';
import {KqBotteCollection} from '/src/components/placard/KqBotteCollection';
import {KQ_ACTIVE_CARDS} from '/src/lib/kanab-quest-game';
import {getKqBuddieCultivationProfile} from '/src/lib/kanab-quest-buddie-cultivation';
import {installPlacardCardShopFixture} from './placard-card-shop.mjs';
installPlacardCardShopFixture(KQ_ACTIVE_CARDS,getKqBuddieCultivationProfile);
createRoot(document.getElementById('root')).render(<main data-kq-skin="estran" data-kq-signage="current"><KqBotteCollection embedded initialSection="buddies" onClose={()=>{}} /></main>);
