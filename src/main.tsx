import '@fontsource-variable/national-park/wght.css';
import 'katex/dist/katex.min.css';
import './main.css';
import { createRoot } from 'react-dom/client';
import App from './App';
import { remember, restore } from './store';

restore();
remember();
createRoot(document.getElementById('root')!).render(<App />);
