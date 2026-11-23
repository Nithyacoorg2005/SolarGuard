import { useEffect, useState } from 'react';
import { CheckCircle2, LoaderCircle, Mail, MapPin, Phone, Save, UserRound } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { supabase } from '@/lib/supabase';

interface ProfileForm {
  name: string;
  email: string;
  country: string;
  state: string;
  city: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  contactNumber: string;
}

const COUNTRY_POSTAL_CODES: Record<string, string> = {
  india: 'in',
  'united states': 'us',
  'united states of america': 'us',
  'united kingdom': 'gb',
  canada: 'ca',
  australia: 'au',
  'new zealand': 'nz',
  germany: 'de',
  france: 'fr',
  spain: 'es',
  italy: 'it',
  netherlands: 'nl',
  brazil: 'br',
  'south africa': 'za',
  singapore: 'sg',
  'united arab emirates': 'ae',
  japan: 'jp',
};

const COUNTRY_OPTIONS = [
  'Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Argentina', 'Armenia', 'Australia',
  'Austria', 'Azerbaijan', 'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium',
  'Belize', 'Benin', 'Bhutan', 'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil',
  'Brunei', 'Bulgaria', 'Burkina Faso', 'Burundi', 'Cambodia', 'Cameroon', 'Canada',
  'Cape Verde', 'Central African Republic', 'Chad', 'Chile', 'China', 'Colombia', 'Comoros',
  'Costa Rica', 'Croatia', 'Cuba', 'Cyprus', 'Czech Republic', 'Democratic Republic of the Congo',
  'Denmark', 'Djibouti', 'Dominican Republic', 'Ecuador', 'Egypt', 'El Salvador',
  'Estonia', 'Eswatini', 'Ethiopia', 'Fiji', 'Finland', 'France', 'Gabon', 'Gambia',
  'Georgia', 'Germany', 'Ghana', 'Greece', 'Grenada', 'Guatemala', 'Guinea', 'Guyana',
  'Haiti', 'Honduras', 'Hong Kong', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iran',
  'Iraq', 'Ireland', 'Israel', 'Italy', 'Ivory Coast', 'Jamaica', 'Japan', 'Jordan',
  'Kazakhstan', 'Kenya', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Latvia', 'Lebanon', 'Lesotho',
  'Liberia', 'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Madagascar', 'Malawi',
  'Malaysia', 'Maldives', 'Mali', 'Malta', 'Mauritania', 'Mauritius', 'Mexico', 'Moldova',
  'Monaco', 'Mongolia', 'Montenegro', 'Morocco', 'Mozambique', 'Myanmar', 'Namibia',
  'Nepal', 'Netherlands', 'New Zealand', 'Nicaragua', 'Niger', 'Nigeria', 'North Korea',
  'North Macedonia', 'Norway', 'Oman', 'Pakistan', 'Palestine', 'Panama', 'Papua New Guinea',
  'Paraguay', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Qatar', 'Republic of the Congo',
  'Romania', 'Russia', 'Rwanda', 'Saudi Arabia', 'Senegal', 'Serbia', 'Sierra Leone',
  'Singapore', 'Slovakia', 'Slovenia', 'Somalia', 'South Africa', 'South Korea', 'South Sudan',
  'Spain', 'Sri Lanka', 'Sudan', 'Suriname', 'Sweden', 'Switzerland', 'Syria',
  'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'Togo', 'Trinidad and Tobago', 'Tunisia',
  'Turkey', 'Turkmenistan', 'Uganda', 'Ukraine', 'United Arab Emirates',
  'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan', 'Vanuatu', 'Vatican City',
  'Venezuela', 'Vietnam', 'Yemen', 'Zambia', 'Zimbabwe',
];

function getCountryCode(country: string) {
  const normalized = country.trim().toLowerCase();
  return COUNTRY_POSTAL_CODES[normalized];
}

export function ProfilePage() {
  const { user } = useAuth();
  const [form, setForm] = useState<ProfileForm>({
    name: '',
    email: '',
    country: '',
    state: '',
    city: '',
    addressLine1: '',
    addressLine2: '',
    postalCode: '',
    contactNumber: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postalLookupStatus, setPostalLookupStatus] = useState<'idle' | 'loading' | 'found' | 'not-found'>('idle');

  useEffect(() => {
    const countryCode = getCountryCode(form.country);
    const postalCode = form.postalCode.trim();

    const minimumLength = countryCode === 'in' ? 6 : 3;
    if (!countryCode || postalCode.length < minimumLength) {
      setPostalLookupStatus('idle');
      return;
    }

    setPostalLookupStatus('loading');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      try {
        let city = '';
        let state = '';

        if (countryCode === 'in') {
          const response = await fetch(
            `https://api.postalpincode.in/pincode/${encodeURIComponent(postalCode)}`,
            { signal: controller.signal },
          );

          if (response.ok) {
            const result = await response.json() as Array<{
              Status?: string;
              PostOffice?: Array<{ District?: string; State?: string; Name?: string }>;
            }>;
            const office = result[0]?.PostOffice?.[0];
            if (office) {
              city = office.District || office.Name || '';
              state = office.State || '';
            }
          }
        }

        if (!city) {
          const response = await fetch(
            `https://api.zippopotam.us/${countryCode}/${encodeURIComponent(postalCode)}`,
            { signal: controller.signal },
          );

          if (response.ok) {
            const result = await response.json() as {
              places?: Array<{ 'place name'?: string; 'state'?: string }>;
            };
            const place = result.places?.[0];
            city = place?.['place name'] || '';
            state = place?.['state'] || '';
          }
        }

        if (!city) {
          setPostalLookupStatus('not-found');
          return;
        }

        setForm((current) => ({
          ...current,
          city: city || current.city,
          state: state || current.state,
        }));
        setPostalLookupStatus('found');
      } catch (lookupError) {
        if (!(lookupError instanceof DOMException && lookupError.name === 'AbortError')) {
          setPostalLookupStatus('not-found');
        }
      }
    }, 500);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [form.country, form.postalCode]);

  useEffect(() => {
    if (!user) return;

    const metadata = user.user_metadata ?? {};
    const derivedName =
      (typeof metadata.name === 'string' && metadata.name.trim())
      || (typeof metadata.full_name === 'string' && metadata.full_name.trim())
      || (user.email ? user.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) : '');

    setForm({
      name: derivedName,
      email: user.email ?? '',
      country: typeof metadata.country === 'string' ? metadata.country : '',
      state: typeof metadata.state === 'string' ? metadata.state : '',
      city: typeof metadata.city === 'string' ? metadata.city : '',
      addressLine1: typeof metadata.address_line1 === 'string' ? metadata.address_line1 : '',
      addressLine2: typeof metadata.address_line2 === 'string' ? metadata.address_line2 : '',
      postalCode: typeof metadata.postal_code === 'string' ? metadata.postal_code : '',
      contactNumber: typeof metadata.contact_number === 'string' ? metadata.contact_number : '',
    });
  }, [user]);

  const updateField = (field: keyof ProfileForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setSaved(false);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        name: form.name.trim(),
        full_name: form.name.trim(),
        country: form.country.trim(),
        state: form.state.trim(),
        city: form.city.trim(),
        address_line1: form.addressLine1.trim(),
        address_line2: form.addressLine2.trim(),
        postal_code: form.postalCode.trim(),
        contact_number: form.contactNumber.trim(),
        profile_completed: Boolean(
          form.name.trim()
          && form.country.trim()
          && form.state.trim()
          && form.city.trim()
          && form.addressLine1.trim()
          && form.postalCode.trim()
          && form.contactNumber.trim()
        ),
      },
    });

    if (updateError) {
      setError(updateError.message);
    } else {
      setSaved(true);
    }
    setSaving(false);
  };

  const initials = form.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-ink-900">User Profile</h2>
        <p className="mt-1 text-sm text-ink-500">Manage your personal and contact information.</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <form onSubmit={handleSubmit} className="rounded-2xl border border-ink-200/60 bg-white overflow-hidden">
          <div className="border-b border-ink-100 px-6 py-4">
            <h3 className="text-sm font-semibold text-ink-700">Personal Information</h3>
          </div>

          <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-700">
                <UserRound size={15} /> Full Name
              </span>
              <input
                type="text"
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-700">
                <Mail size={15} /> Email Address
              </span>
              <input
                type="email"
                value={form.email}
                readOnly
                className="w-full rounded-xl border border-ink-200 bg-ink-50 px-3.5 py-3 text-sm text-ink-500 outline-none"
              />
            </label>

            <label>
              <span className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-700">
                <Phone size={15} /> Contact Number
              </span>
              <input
                type="tel"
                value={form.contactNumber}
                onChange={(event) => updateField('contactNumber', event.target.value)}
                placeholder="Enter your contact number"
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-700">
                <MapPin size={15} /> Address
              </span>
            </label>

            <label>
              <span className="mb-2 block text-sm font-medium text-ink-700">Country</span>
              <select
                value={form.country}
                onChange={(event) => updateField('country', event.target.value)}
                required
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              >
                <option value="">Select a country</option>
                {COUNTRY_OPTIONS.map((country) => (
                  <option key={country} value={country}>{country}</option>
                ))}
              </select>
            </label>

            <label>
              <span className="mb-2 block text-sm font-medium text-ink-700">State / Province</span>
              <input
                type="text"
                value={form.state}
                onChange={(event) => updateField('state', event.target.value)}
                placeholder="State or province"
                required
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              />
            </label>

            <label>
              <span className="mb-2 block text-sm font-medium text-ink-700">City</span>
              <input
                type="text"
                value={form.city}
                onChange={(event) => updateField('city', event.target.value)}
                placeholder="City"
                required
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              />
            </label>

            <label>
              <span className="mb-2 flex items-center justify-between text-sm font-medium text-ink-700">
                <span>Postal / PIN Code</span>
                {postalLookupStatus === 'loading' && (
                  <span className="flex items-center gap-1 text-xs font-normal text-ink-400">
                    <LoaderCircle size={12} className="animate-spin" /> Looking up
                  </span>
                )}
                {postalLookupStatus === 'found' && (
                  <span className="text-xs font-normal text-green-700">City & state found</span>
                )}
              </span>
              <input
                type="text"
                value={form.postalCode}
                onChange={(event) => updateField('postalCode', event.target.value)}
                placeholder="Postal or PIN code"
                required
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-ink-700">Address Line 1</span>
              <input
                type="text"
                value={form.addressLine1}
                onChange={(event) => updateField('addressLine1', event.target.value)}
                placeholder="House / building number and street"
                required
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-ink-700">Address Line 2 <span className="font-normal text-ink-400">(Optional)</span></span>
              <input
                type="text"
                value={form.addressLine2}
                onChange={(event) => updateField('addressLine2', event.target.value)}
                placeholder="Apartment, suite, landmark, or area"
                className="w-full rounded-xl border border-ink-200 px-3.5 py-3 text-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-6 py-4">
            <div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              {saved && (
                <p className="flex items-center gap-1.5 text-sm font-medium text-green-700">
                  <CheckCircle2 size={15} /> Profile saved
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-ink-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        <aside className="h-fit rounded-2xl border border-ink-200/60 bg-white p-6 text-center lg:sticky lg:top-24">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-ink-900 text-2xl font-semibold text-white ring-4 ring-ink-100">
            {initials}
          </div>
          <h3 className="mt-4 text-lg font-semibold text-ink-900">{form.name.trim() || 'User'}</h3>
          <p className="mt-1 break-all text-xs text-ink-400">{user?.email}</p>

          <div className="mt-5 border-t border-ink-100 pt-5 text-left">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-400">Account ID</p>
            <p className="mt-1 break-all font-mono text-xs text-ink-600">{user?.id}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
