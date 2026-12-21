import { Link } from "react-router-dom";
import { ArrowRight, Pencil, Plus } from "lucide-react";
import { useWorkspace } from "./lib";
import { Heading, Health, ServiceIcon } from "./ui";

export default function Services() {
  const { services, openService } = useWorkspace();
  return (
    <>
      <Heading
        title="Services"
        subtitle="Health reflects the highest priority active incident."
      >
        <button className="btn primary" onClick={() => openService()}>
          <Plus /> Add service
        </button>
      </Heading>
      <div className="service-grid">
        {services.map((s) => (
          <section className="panel service-card" key={s._id}>
            <div className="flex items-center gap-3">
              <ServiceIcon icon={s.icon} />
              <h2 className="flex-1">{s.name}</h2>
              <button
                className="icon-button"
                aria-label={"Edit " + s.name}
                onClick={() => openService(s)}
              >
                <Pencil />
              </button>
            </div>
            <p>{s.description || "No internal description."}</p>
            <footer>
              <Health value={s.health} />
              <Link className="link" to={"/incidents?service=" + s._id}>
                {s.count} active <ArrowRight />
              </Link>
            </footer>
          </section>
        ))}
      </div>
      {!services.length && (
        <div className="panel empty">
          Add your first service to start tracking incidents.
        </div>
      )}
    </>
  );
}
