import { render } from 'preact';
import './shared';
import './landing.css';
import { Landing } from './Landing';

render(<Landing />, document.getElementById('app')!);
