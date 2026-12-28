import '@fontsource-variable/national-park/wght.css';
import 'katex/dist/katex.min.css';
import './main.css';
import { createRoot } from 'react-dom/client';
import App from './App';
import { followAddress, remember, restore, useStore } from './store';

restore();
document.documentElement.dataset.theme = useStore.getState().look;
followAddress();
remember();
createRoot(document.getElementById('root')!).render(<App />);
