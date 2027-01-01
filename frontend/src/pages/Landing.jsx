import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight, Ambulance, Camera, Clock, Fuel, Github, Linkedin } from 'lucide-react';
import { Link } from 'react-router-dom';

import { useMediaQuery } from '../components/hooks.js';
import benchmark from '../data/benchmark.json';
import { TEAM } from '../data/team.js';
import { groupResults, reductionRange, shortWait } from '../simulation/comparison.js';
import { seconds } from '../simulation/describe.js';
import './Landing.css';

// The 3D city is large, so the page is shown first and the city replaces a picture later
const LandingScene = lazy(() => import('../scene/LandingScene.jsx'));

const REPOSITORY = 'https://github.com/SiddhiGawade/SmartFlow';
const groups = groupResults(benchmark.scenarios);
const { ambulance } = benchmark;

const IDEA = [
  ['See', 'A camera on every signal watches its road.'],
  ['Count', 'It counts the vehicles, up to 60 metres away.'],
  ['Decide', 'Simple rules choose who goes next, and for how long.'],
  ['Go', 'The light changes, and a green nobody is using ends early.'],
];

const TRY = [
  { path: '/problem', picture: 'problem', name: 'The problem', text: 'A fixed timer that cannot see the road.' },
  { path: '/stage1', picture: 'stage1', name: 'One smart junction', text: 'The same traffic, with cameras and a smart signal.' },
  { path: '/stage2', picture: 'stage2', name: 'A highway', text: 'Three crossings, each with its own decisions.' },
  { path: '/ambulance', picture: 'ambulance', name: 'Ambulance priority', text: 'Send an ambulance and watch its road clear.' },
];

const RESULTS = [
  {
    value: reductionRange(groups, 'stage1'),
    name: 'less waiting at one junction',
    note: 'Compared with a fixed timer, depending on the traffic.',
  },
  {
    value: reductionRange(groups, 'stage2'),
    name: 'less waiting on the highway',
    note: 'With three crossings, from light to heavy traffic.',
  },
  {
    value: shortWait(ambulance.adaptive.avg_wait),
    name: 'average ambulance wait',
    note: `Instead of ${seconds(ambulance.fixed.avg_wait)} with a fixed timer.`,
  },
];

const REASONS = [
  { Icon: Clock, name: 'Less time lost', text: 'Nobody should wait at a red light for an empty road.' },
  { Icon: Fuel, name: 'Less fuel burned', text: 'An engine that idles still burns fuel. Less standing still means less CO₂. That is the aim, and we have not measured it yet.' },
  { Icon: Ambulance, name: 'A clear road in an emergency', text: 'An ambulance gets the next green, so it hardly has to stop.' },
];

/** Shows the picture instead if the 3D city cannot run. */
class PictureInstead extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Follows the page: `scroll` is 0 at the first section and 2 at the third. */
function useStoryScroll(story) {
  const scroll = useRef(0);
  const [part, setPart] = useState(0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onScroll = () => {
      const tops = [...story.current.querySelectorAll('section')].map((s) => s.offsetTop);
      const y = window.scrollY - story.current.offsetTop;
      const next = tops.findIndex((top) => top > y);
      const i = next < 0 ? tops.length - 1 : Math.max(0, next - 1);
      const length = (tops[i + 1] ?? Infinity) - tops[i];
      scroll.current = Math.max(0, i + (y - tops[i]) / length);
      setPart(Math.round(scroll.current));
      setVisible(y < story.current.offsetHeight - 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [story]);
  return { scroll, part, visible };
}

function City({ story }) {
  const phone = useMediaQuery('(max-width: 760px)');
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { scroll, part, visible } = useStoryScroll(story);
  const [ready, setReady] = useState(false);
  const [start, setStart] = useState(false);

  // Let the text and the picture appear first
  useEffect(() => {
    const timer = setTimeout(() => setStart(true), 400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="landing-city" aria-hidden>
      <picture>
        <source media="(max-width: 760px)" srcSet="/pictures/city-phone.webp" />
        <img src="/pictures/city.webp" alt="" fetchPriority="high" />
      </picture>
      {start && !still && (
        <PictureInstead>
          <Suspense fallback={null}>
            <div className={`landing-canvas ${ready ? 'ready' : ''}`}>
              <LandingScene
                scroll={scroll}
                smart={part >= 2}
                active={visible}
                phone={phone}
                onReady={() => setReady(true)}
              />
            </div>
          </Suspense>
        </PictureInstead>
      )}
    </div>
  );
}

export default function Landing() {
  const story = useRef(null);
  return (
    <div className="landing">
      <header className="landing-bar">
        <Link className="landing-brand" to="/">
          <img src="/icon.svg" alt="" /> SmartFlow
        </Link>
        <nav aria-label="On this page">
          <a href="#idea">How it works</a>
          <a href="#results">Results</a>
          <a href="#team">Team</a>
        </nav>
        <Link className="landing-button small" to="/problem">Open the city</Link>
      </header>

      <main>
        <div className="landing-story" ref={story}>
          <City story={story} />

          <section className="landing-hero">
            <div className="landing-words">
              <h1>Traffic lights that look before they change.</h1>
              <p>
                A simulated city where cameras watch the roads and the lights follow the traffic,
                instead of a fixed timer.
              </p>
              <div className="landing-buttons">
                <Link className="landing-button" to="/problem">
                  Watch the city <ArrowRight size={20} aria-hidden />
                </Link>
                <a className="landing-button quiet" href="#idea">How it works</a>
              </div>
            </div>
          </section>

          <section id="problem">
            <div className="landing-words">
              <h2>You have waited at a red light for nobody.</h2>
              <p>
                Most of us have. A fixed timer gives every road the same green, busy or empty.
              </p>
              <p>
                In 2025, an average 10 km drive took 36 minutes in{' '}
                <a href="https://www.tomtom.com/traffic-index/city/bengaluru">Bengaluru</a> and 33 in{' '}
                <a href="https://www.tomtom.com/traffic-index/city/pune/">Pune</a>, according to TomTom.
              </p>
            </div>
          </section>

          <section id="idea">
            <div className="landing-words">
              <h2>See. Count. Decide. Go.</h2>
              <ol className="landing-idea">
                {IDEA.map(([name, text]) => (
                  <li key={name}><strong>{name}</strong> {text}</li>
                ))}
              </ol>
            </div>
          </section>
        </div>

        <div className="landing-page">
          <section aria-labelledby="try">
            <h2 id="try">Try it yourself</h2>
            <p className="landing-lead">
              Four short scenes. Change the traffic, ride in a car, or switch to night.
            </p>
            <div className="landing-cards">
              {TRY.map(({ path, picture, name, text }) => (
                <Link className="landing-card" to={path} key={path}>
                  <img src={`/pictures/${picture}.webp`} alt="" loading="lazy" width="960" height="600" />
                  <h3>{name} <ArrowRight size={18} aria-hidden /></h3>
                  <p>{text}</p>
                </Link>
              ))}
            </div>
          </section>

          <section id="results">
            <h2>What it changes</h2>
            <p className="landing-lead">
              Measured in our simulation, in {benchmark.runs} runs of {benchmark.minutes} minutes for
              every kind of traffic. Both signals got exactly the same vehicles.
            </p>
            <dl className="landing-results">
              {RESULTS.map(({ value, name, note }) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd className="landing-number">{value}</dd>
                  <dd>{note}</dd>
                </div>
              ))}
            </dl>
            <Link className="landing-more" to="/analytics">
              See all results <ArrowRight size={18} aria-hidden />
            </Link>
          </section>

          <section aria-labelledby="why">
            <h2 id="why">Why it matters</h2>
            <ul className="landing-reasons">
              {REASONS.map((reason) => (
                <li key={reason.name}>
                  <reason.Icon size={30} aria-hidden />
                  <h3>{reason.name}</h3>
                  <p>{reason.text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="real" className="landing-real">
            <h2 id="real">What is real, and what is not</h2>
            <div>
              <h3>Real</h3>
              <p>
                The traffic model, in which every vehicle speeds up, brakes and keeps its distance. The
                rules that choose the green light. The measured results.
              </p>
            </div>
            <div>
              <h3>Simulated</h3>
              <p>
                The city, the vehicles and the cameras. There is no video here: the simulation already
                knows where each vehicle is. On a real road, computer vision would do the counting.
                SmartFlow does not control real signals.
              </p>
            </div>
          </section>

          <section id="team">
            <h2>The team</h2>
            <ul className="landing-team">
              {TEAM.map(({ name, role, text, photo, linkedin, github }) => (
                <li key={name}>
                  <img src={photo} alt={name} loading="lazy" width="320" height="320" />
                  <div>
                    <h3>{name}</h3>
                    <strong>{role}</strong>
                    <p>{text}</p>
                    <a href={linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${name} on LinkedIn`}>
                      <Linkedin size={20} />
                    </a>
                    <a href={github} target="_blank" rel="noopener noreferrer" aria-label={`${name} on GitHub`}>
                      <Github size={20} />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      <footer className="landing-footer">
        <p><Camera size={18} aria-hidden /> Ready to look around?</p>
        <Link className="landing-button" to="/problem">Open the city</Link>
        <a className="landing-source" href={REPOSITORY} target="_blank" rel="noopener noreferrer">
          <Github size={18} aria-hidden /> Source code
        </a>
        {/* The licences of the van, truck and ambulance require this */}
        <small className="landing-credits">
          3D vehicles from Poly Pizza: <a href="https://poly.pizza/m/aT_24cDaW1a">Van</a> by Poly by
          Google, <a href="https://poly.pizza/m/EWp0hGvZPV">Truck</a> and{' '}
          <a href="https://poly.pizza/m/4JxDoxLnRd">Ambulance Car</a> by Zsky, all three{' '}
          <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>, colours and sizes
          changed. <a href="https://poly.pizza/m/Cz6yDaUcM9">Car</a> by Quaternius,{' '}
          <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.
        </small>
      </footer>
    </div>
  );
}
