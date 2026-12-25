import React from 'react'; import {createRoot} from 'react-dom/client';
import {NotebookFlipBook} from '/src/components/contest/NotebookFlipBook.tsx';
window.moves=[];
const Left=React.createElement('div',null,React.createElement('p',null,'Page gauche'),React.createElement('input',{type:'text','aria-label':'Note fictive'}));
const Right=React.createElement('p',null,'Page droite');
createRoot(document.getElementById('root')).render(React.createElement(NotebookFlipBook,{left:Left,right:Right,cover:React.createElement('span',null,'Ouvrir'),onActivePageChange:page=>window.moves.push(page)}));
