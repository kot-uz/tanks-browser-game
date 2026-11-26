import { render } from 'preact';
import { getLang } from './i18n';
import { App } from './ui/App';
import './styles.css';

document.documentElement.lang = getLang();

const root = document.getElementById('app');
if (root) render(<App />, root);
