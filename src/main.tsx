import { render } from 'preact';
import { getLang } from './i18n';
import { initPwa } from './pwa';
import { App } from './ui/App';
import './styles.css';

document.documentElement.lang = getLang();
initPwa();

const root = document.getElementById('app');
if (root) render(<App />, root);
