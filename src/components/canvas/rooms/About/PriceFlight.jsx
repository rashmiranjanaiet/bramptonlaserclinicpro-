import { pricePhoto } from '../../../../config/media';
import { useRef, useEffect } from 'react';
import './priceFlight.scss';

const count = (group) => (group.facial ? 4 : 6);
const format = (value) => '$' + value.toLocaleString('en-CA');

export default function RateTable({ group, close }) {
    const ref = useRef();
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    return (
        <dialog
            className="flight-table"
            ref={ref}
            aria-label={group.title}
            onCancel={close}
            onKeyDown={(e) => {
                if (e.key === 'Escape') e.stopPropagation();
            }}
            onClick={(e) => {
                if (e.target === ref.current) close();
            }}
        >
            <div>
                <button aria-label="Close prices" onClick={close}>
                    ×
                </button>
                <small>Published treatment rates</small>
                <h2>{group.title}</h2>
                <table>
                    <thead>
                        <tr>
                            <th>Service</th>
                            <th>1 treatment</th>
                            <th>{count(group)} treatments</th>
                        </tr>
                    </thead>
                    <tbody>
                        {group.rows.map(([name, single, pack]) => (
                            <tr key={name}>
                                <td>{name}</td>
                                <td>{format(single)}</td>
                                <td>{format(pack)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <p>
                    Please call <a href="tel:+16477092737">647-709-2737</a> to confirm current rates and
                    availability.
                </p>
                <div className="flight-split" aria-hidden="true">
                    <img src={pricePhoto(group.image)} alt="" />
                    <img src={pricePhoto(group.image)} alt="" />
                </div>
            </div>
        </dialog>
    );
}
