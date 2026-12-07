import { mount } from 'svelte';
import '../../../src/app/app.css';
import './popup.css';
import Popup from './Popup.svelte';

mount(Popup, { target: document.getElementById('app')! });
