import { mount } from 'svelte';
import '../../../src/app/app.css';
import '../../../src/bridge/extension.css';
import './popup.css';
import Popup from './Popup.svelte';

mount(Popup, { target: document.getElementById('app')! });
