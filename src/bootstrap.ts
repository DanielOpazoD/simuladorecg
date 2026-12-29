// Keep the existing application owners. This layer changes only DOM interaction.
import './main';
import './ui/accessibility.css';
import './ui/workspace.css';
import './ui/paper-first.css';
import './ui/reading-dialogs.css';
import './ui/lead-map.css';
import "./ui/lead-map-focus.css";
import "./ui/coronary-view.css";
import "./ui/regional-view.css";
import "./ui/echo-view.css";
import { installAccessibility } from './ui/accessibility';
installAccessibility();
