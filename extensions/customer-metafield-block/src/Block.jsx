import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { fetchCustomerMetafields } from './api';

export default async () => {
  render(<Extension />, document.body);
};

export function Extension() {
  const { i18n, customer, action } = shopify;
  const [state, setState] = useState('');
  const [conversations, setConversations] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  function doFetch() {
    setLoading(true);
    setError(null);
    fetchCustomerMetafields(customer.id)
      .then((fields) => {
        console.log(`[metafield-ui] loaded state="${fields.state}" conversations="${fields.conversations}"`);
        setState(fields.state);
        setConversations(fields.conversations);
      })
      .catch((err) => {
        console.error('[metafield-ui] Failed to load metafields:', err);
        setError(err.message || i18n.translate('load_error'));
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    doFetch();
  }, [customer.id]);

  function handleEdit() {
    action.presentModal();
  }

  if (loading) {
    return (
      <s-pos-block heading={i18n.translate('block_heading')}>
        <s-box padding="large">
          <s-text>{i18n.translate('loading')}</s-text>
        </s-box>
      </s-pos-block>
    );
  }

  if (error) {
    return (
      <s-pos-block heading={i18n.translate('block_heading')}>
        <s-box padding="large">
          <s-badge status="critical">{error}</s-badge>
        </s-box>
      </s-pos-block>
    );
  }

  return (
    <s-pos-block heading={i18n.translate('block_heading')}>
      <s-button slot="secondary-actions" onClick={handleEdit}>
        {i18n.translate('edit')}
      </s-button>

      <s-section heading={i18n.translate('field_state')}>
        <s-box padding="small">
          <s-text>{state || i18n.translate('empty_value')}</s-text>
        </s-box>
      </s-section>

      <s-section heading={i18n.translate('field_conversations')}>
        <s-box padding="small">
          <s-text>{conversations || i18n.translate('empty_value')}</s-text>
        </s-box>
      </s-section>
    </s-pos-block>
  );
}
