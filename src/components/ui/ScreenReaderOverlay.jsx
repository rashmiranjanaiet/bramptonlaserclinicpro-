import { clinicLabels } from '../../config/clinicLabels';
import { useScene } from '../../context/SceneContext';
import catalog from '../../config/galleryTreatments.json';
import prices from '../../config/priceList.json';
import { CLINIC_SIGNS } from '../../config/contactLinks';
import '../../styles/ScreenReaderOverlay.scss';

/**
 * ScreenReaderOverlay — A7 Accessibility
 * 
 * Invisible HTML layer providing screen reader access to 3D canvas content.
 * Contains buttons/links matching interactive 3D elements (doors, rooms).
 * Visually hidden via .sr-only but fully accessible to assistive tech.
 */
const ScreenReaderOverlay = () => {
    const { hasEntered, isInRoom, currentRoom, teleportTo, openOverlay, requestExit } = useScene();
    
    // Pobieranie danych do wygenerowania niewidocznego HTML-a dla SEO / robotów

    return (
        <div className="sr-overlay" role="complementary" aria-label="Accessible clinic navigation">
            {/* Skip to content link */}
            <a href="#sr-main-nav" className="sr-only sr-focusable">
                Skip to accessible navigation
            </a>

            {/* Main accessible navigation */}
            <nav id="sr-main-nav" className="sr-only" aria-label="Clinic rooms">
                <h1>Brampton Laser Clinic</h1>
                <h2>Clinic Navigation</h2>

                {!hasEntered && (
                    <p>Welcome to Brampton Laser Clinic. Click or press Enter on the doors to enter.</p>
                )}

                {hasEntered && !isInRoom && (
                    <>
                        <p>Choose a clinic room or browse facial treatments.</p>
                        <ul>
                            {Object.entries(clinicLabels).map(([id, label]) => (
                                <li key={id}><button onClick={() => teleportTo(id)} type="button">{label}</button></li>
                            ))}
                            <li>
                                <button onClick={() => openOverlay({ layout: 'facials' })} type="button" aria-haspopup="dialog">
                                    Dermaloca Facials
                                </button>
                            </li>
                        </ul>
                    </>
                )}

                {hasEntered && isInRoom && (
                    <>
                        <p>You are in the {clinicLabels[currentRoom]} room.</p>
                        <button onClick={requestExit} type="button">
                            Go back to corridor
                        </button>

                        {/* Room-specific content descriptions */}
                        {currentRoom === 'about' && (
                            <div aria-label={clinicLabels[currentRoom]}>
                                <h3>Price List</h3>
                                {prices.map(group => (
                                    <section key={group.title}>
                                        <h4>{group.title}</h4>
                                        <ul>{group.rows.map(([name, single, pack]) => (
                                            <li key={name}>{name} · {single} dollars for one, {pack} dollars for {group.facial ? 4 : 6}</li>
                                        ))}</ul>
                                    </section>
                                ))}
                            </div>
                        )}
                        {currentRoom === 'gallery' && (
                            <div aria-label={clinicLabels[currentRoom]}>
                                <h3>Treatments</h3>
                                <p>Choose a hanging lantern to open its treatment. Use the arrow keys to browse all nine.</p>
                                <ul>
                                    {catalog.services.map((service) => (
                                        <li key={service.slug}>{service.name}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {currentRoom === 'contact' && (
                            <div aria-label={clinicLabels[currentRoom]}>
                                <h3>Contact Brampton Laser Clinic</h3>
                                <ul>
                                    {CLINIC_SIGNS.map(({ label, href }) => (
                                        <li key={label}>
                                            <a href={href} target={href.startsWith('tel:') ? undefined : '_blank'} rel="noopener noreferrer">
                                                {label}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {currentRoom === 'studio' && (
                            <div aria-label={clinicLabels[currentRoom]}>
                                <h3>Clinical Studies</h3>
                                <p>Select a device or a topic in Clinical Studies to browse publications and before-and-after photos.</p>
                            </div>
                        )}

                        {/* Quick navigation to other rooms */}
                        <h3>Quick Navigation</h3>
                        <ul>
                            {Object.entries(clinicLabels).map(([id, label]) => currentRoom !== id && (
                                <li key={id}><button onClick={() => teleportTo(id)} type="button">Go to {label}</button></li>
                            ))}
                        </ul>
                    </>
                )}
            </nav>

            {/* Live region for state changes */}
            <div aria-live="polite" aria-atomic="true" className="sr-only">
                {isInRoom && `Entered ${clinicLabels[currentRoom]} room`}
            </div>
        </div>
    );
};

export default ScreenReaderOverlay;
