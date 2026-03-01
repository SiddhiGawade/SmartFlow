import { useEffect, useRef } from "react";
import { Linkedin, Github } from "lucide-react";
import "./AboutUs.css";

const team = [
  {
    name: "Siddhi Gawade",
    role: "AI & System Design",
    desc: "Designed narrative detection pipeline and system architecture.",
    image: "/siddhi.jpeg",
    linkedin: "https://www.linkedin.com/in/siddhi-gawade/",
    github: "https://github.com/SiddhiGawade"
  },
  {
    name: "Sejal Dhanve",
    role: "Frontend & UX",
    desc: "Built interactive UI and visual storytelling experience.",
    image: "/sejal.jpeg",
    linkedin: "https://www.linkedin.com/in/sejal-dhanve-b01882310/",
    github: "https://github.com/sejaldhanve"
  }
];

export default function MeetTheTeam() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const elements = sectionRef.current.querySelectorAll(".reveal");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("active");
          }
        });
      },
      { threshold: 0.2 }
    );

    elements.forEach(el => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <section className="about-container" id="team" ref={sectionRef}>
      <div className="about-wrapper">

        <h2 className="about-heading reveal">
          Meet the Team
        </h2>

        <p className="about-description reveal">
          A small, focused team combining AI, market research, and design to decode how narratives <br className="desktop-break" /> move commodity markets.
        </p>

        <div className="about-grid">
          {team.map((member, index) => (
            <div
              className="about-card reveal"
              style={{ transitionDelay: `${(index + 1) * 150}ms` }}
              key={index}
            >
              <div className="about-avatar-wrapper">
                <img src={member.image} alt={member.name} className="about-avatar" />
              </div>

              <h3 className="about-name">{member.name}</h3>
              <span className="about-role">{member.role}</span>
              <p className="about-desc">{member.desc}</p>

              <div className="about-socials">
                  <a href={member.linkedin} target="_blank" rel="noopener noreferrer" className="about-social-link">
                      <Linkedin size={18} />
                  </a>
                  <a href={member.github} target="_blank" rel="noopener noreferrer" className="about-social-link">
                      <Github size={18} />
                  </a>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
