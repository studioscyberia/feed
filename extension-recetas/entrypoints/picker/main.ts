import { mount } from 'svelte';
import '../../../src/app/app.css';
import '../../../src/bridge/extension.css';
import './picker.css';
import Picker from './Picker.svelte';

mount(Picker, { target: document.getElementById('app')! });
